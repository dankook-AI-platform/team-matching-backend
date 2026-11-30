"""매칭 실행 흐름: 요청 → (백그라운드) 계산 → 상태 조회 → 관리자 확정."""

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.errors import bad_request, not_found
from app.domains.matching.participants import PARTICIPANT_SELECTORS
from app.domains.matching.schemas import MatchingRunOut, ProposedTeam
from app.domains.projects import repository as project_repo
from app.domains.projects.service import get_project_or_404, require_owner
from app.domains.sections import service as section_service
from app.domains.teams import service as team_service
from app.domains.teams.schemas import TeamOut
from app.domains.timetables.service import free_slots_by_user
from app.domains.users import repository as user_repo
from app.matching import PLANNERS
from app.matching.common.meeting_slots import common_windows, recommend_meeting_slots
from app.matching.common.timegrid import SLOT_MINUTES
from app.models import MatchingRun, PeerReview, Project, Team, TeamMeetingVote, TeamMember, User

log = logging.getLogger(__name__)


def start_run(db: Session, user: User, project_id: int, preview: bool = False) -> tuple[MatchingRunOut, list[str]]:
    """preview=True면 모집을 닫지 않고 지금 신청자로 편성을 미리 본다 (확정하면 그때 닫힌다)."""
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    if project.status == "confirmed":
        raise bad_request("ALREADY_CONFIRMED", "이미 팀이 확정된 팀플입니다.")

    participants = PARTICIPANT_SELECTORS[project.matching_type](db, project)
    if len(participants) < 2:
        raise bad_request("NOT_ENOUGH_PARTICIPANTS", "매칭할 학생이 2명 이상이어야 합니다.")

    if not preview:
        project.status = "closed"  # 모집 마감
    run = MatchingRun(project_id=project.id, result={**_snapshot(db, project, participants), "preview": preview})
    db.add(run)
    db.commit()
    return to_out(run, project), participants


def _snapshot(db: Session, project: Project, participant_ids: list[str]) -> dict:
    """실행 시점의 대상·제외 학생과 조건. 결과(teams)는 계산이 끝나면 같은 곳에 붙인다."""
    excluded = []
    if project.section_id is not None:
        chosen = set(participant_ids)
        for student in section_service.list_students(db, db.get(User, project.owner_id), project.section_id):
            if student.user_id in chosen:
                continue
            if project.matching_type == "recruit":
                reasons = ["미신청"]
            else:
                reasons = [
                    r
                    for r, missing in (
                        ("시간표 미등록", not student.has_timetable),
                        ("해당 과목 미등록", student.has_timetable and not student.has_course),
                        ("공유 미동의", not student.share_consent),
                    )
                    if missing
                ]
            excluded.append({"user_id": student.user_id, "display_name": student.display_name, "reasons": reasons})
    _, missing = free_slots_by_user(db, participant_ids)
    users = user_repo.get_users(db, participant_ids)
    return {
        "participant_ids": participant_ids,
        "participants": [
            {"user_id": u, "display_name": users[u].display_name, "has_timetable": u not in missing} for u in participant_ids
        ],
        "excluded": excluded,
        "conditions": {"team_size": project.team_size, "min_meeting_minutes": project.min_meeting_minutes},
    }


def execute_run(run_id: int, participant_ids: list[str]) -> None:
    """백그라운드 작업. 요청 세션과 분리된 새 세션을 쓴다."""
    # shortcut: 서버 프로세스 안의 BackgroundTasks라 재시작하면 작업이 끊김(시작 시 fail_interrupted_runs가 실패로 표시), 동시 매칭이 많아지면 작업 큐(RQ 등)로 이전
    db = SessionLocal()
    try:
        run = db.get(MatchingRun, run_id)
        project = db.get(Project, run.project_id)
        _set_progress(db, run, "running", 10)

        free, missing = free_slots_by_user(db, participant_ids)
        _set_progress(db, run, "running", 30)

        settings = get_settings()
        roles = project_repo.roles_of(db, project.id, participant_ids) if project.roles else {}
        plans = PLANNERS[project.matching_type](
            free, project.team_size, run.seed, settings.matching_time_limit_seconds, roles_by_user=roles
        )
        _set_progress(db, run, "running", 90)

        users = user_repo.get_users(db, participant_ids)
        run.result = {
            **(run.result or {}),
            "teams": [
                {
                    "number": i + 1,
                    "members": [
                        {"user_id": u, "display_name": users[u].display_name, "has_timetable": u not in missing, "role": roles.get(u)}
                        for u in plan.member_ids
                    ],
                    "missing_roles": missing_roles(project.roles, [roles.get(u) for u in plan.member_ids]),
                    "weekly_common_minutes": len(plan.common_slots) * SLOT_MINUTES,
                    "meeting_slots": recommend_meeting_slots(plan.common_slots, project.min_meeting_minutes),
                    "common_windows": common_windows(plan.common_slots),
                }
                for i, plan in enumerate(plans)
            ]
        }
        _set_progress(db, run, "done", 100)
    except Exception:
        log.exception("matching run %s failed", run_id)
        db.rollback()
        run = db.get(MatchingRun, run_id)
        run.status = "failed"
        run.error_message = "매칭 중 오류가 발생했습니다. 다시 시도해 주세요."
        db.commit()
    finally:
        db.close()


def missing_roles(project_roles: list[str] | None, member_roles: list[str | None]) -> list[str]:
    return [r for r in project_roles or [] if r not in member_roles]


STALE_RUN = timedelta(minutes=5)  # 매칭 계산 제한(기본 10초)보다 충분히 길게


def fail_interrupted_runs(db: Session) -> int:
    """서버가 켜질 때: 끊긴 매칭을 실패로 바꿔 로딩 화면이 멈추지 않게 한다.

    서버리스(Vercel)는 인스턴스가 여러 개 동시에 뜨므로, 다른 인스턴스에서 지금 도는 매칭은 건드리지 않고 오래된 것만 실패 처리한다.
    """
    cutoff = datetime.now(timezone.utc) - STALE_RUN
    active = db.query(MatchingRun).filter(MatchingRun.status.in_(("queued", "running"))).all()
    runs = [r for r in active if r.created_at.replace(tzinfo=r.created_at.tzinfo or timezone.utc) < cutoff]
    for run in runs:
        run.status = "failed"
        run.error_message = "서버가 다시 시작되어 매칭이 중단되었습니다. 다시 시도해 주세요."
    db.commit()
    return len(runs)


def _set_progress(db: Session, run: MatchingRun, status: str, progress: int) -> None:
    run.status = status
    run.progress = progress
    db.commit()


def _get_run_for_owner(db: Session, user: User, run_id: int) -> tuple[MatchingRun, Project]:
    run = db.get(MatchingRun, run_id)
    if run is None:
        raise not_found("매칭")
    project = get_project_or_404(db, run.project_id)
    require_owner(project, user)
    return run, project


def to_out(run: MatchingRun, project: Project) -> MatchingRunOut:
    result = run.result or {}
    teams = [ProposedTeam(**t) for t in result["teams"]] if "teams" in result else None
    return MatchingRunOut(
        participants=result.get("participants", []),
        excluded=result.get("excluded", []),
        conditions=result.get("conditions"),
        preview=bool(result.get("preview")),
        started_at=run.created_at.replace(tzinfo=run.created_at.tzinfo or timezone.utc),  # SQLite는 시간대를 버린다
        id=run.id,
        project_id=project.id,
        matching_type=project.matching_type,
        status=run.status,
        progress=run.progress,
        error_message=run.error_message,
        teams=teams,
    )


def get_run(db: Session, user: User, run_id: int) -> MatchingRunOut:
    run, project = _get_run_for_owner(db, user, run_id)
    return to_out(run, project)


def reopen_project(db: Session, user: User, project_id: int) -> MatchingRunOut:
    """확정을 되돌려 다시 편성할 수 있게 한다. 확정된 팀을 지우고, 그 매칭 결과는 '완료' 상태로 남겨 다시 확정하거나 새로 매칭할 수 있다."""
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    if project.status != "confirmed":
        raise bad_request("NOT_CONFIRMED", "확정된 팀플만 재편성할 수 있습니다.")
    team_ids = [t.id for t in db.query(Team).filter(Team.project_id == project.id)]
    db.query(TeamMeetingVote).filter(TeamMeetingVote.team_id.in_(team_ids)).delete(synchronize_session=False)
    db.query(PeerReview).filter(PeerReview.team_id.in_(team_ids)).delete(synchronize_session=False)
    db.query(TeamMember).filter(TeamMember.team_id.in_(team_ids)).delete(synchronize_session=False)
    db.query(Team).filter(Team.project_id == project.id).delete(synchronize_session=False)
    run = db.query(MatchingRun).filter(MatchingRun.project_id == project.id, MatchingRun.status == "confirmed").first()
    if run is not None:
        run.status = "done"
    project.status = "closed"
    db.commit()
    return to_out(run, project) if run else None


def list_runs(db: Session, user: User, project_id: int) -> list[MatchingRunOut]:
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    return [to_out(r, project) for r in project_repo.list_runs(db, project_id)]


def confirm_run(db: Session, user: User, run_id: int) -> list[TeamOut]:
    """관리자가 편성안을 확정. 확정된 팀은 바꿀 수 없다."""
    run, project = _get_run_for_owner(db, user, run_id)
    if project.status == "confirmed":
        raise bad_request("ALREADY_CONFIRMED", "이미 팀이 확정된 팀플입니다.")
    if run.status != "done":
        raise bad_request("RUN_NOT_DONE", "매칭이 끝난 결과만 확정할 수 있습니다.")

    for proposed in run.result["teams"]:
        team = Team(project_id=project.id, matching_run_id=run.id, number=proposed["number"])
        db.add(team)
        db.flush()
        db.add_all(TeamMember(team_id=team.id, user_id=m["user_id"]) for m in proposed["members"])
    run.status = "confirmed"
    project.status = "confirmed"
    db.commit()
    return team_service.list_project_teams(db, user, project.id)
