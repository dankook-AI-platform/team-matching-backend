"""매칭 실행 흐름: 요청 → (백그라운드) 계산 → 상태 조회 → 관리자 확정."""

import logging

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.errors import bad_request, not_found
from app.domains.matching.participants import PARTICIPANT_SELECTORS
from app.domains.matching.schemas import MatchingRunOut, ProposedTeam
from app.domains.projects.service import get_project_or_404, require_owner
from app.domains.teams import service as team_service
from app.domains.teams.schemas import TeamOut
from app.domains.timetables.service import free_slots_by_user
from app.domains.users import repository as user_repo
from app.matching import PLANNERS
from app.matching.common.meeting_slots import recommend_meeting_slots
from app.matching.common.timegrid import SLOT_MINUTES
from app.models import MatchingRun, Project, Team, TeamMember, User

log = logging.getLogger(__name__)


def start_run(db: Session, user: User, project_id: int) -> tuple[MatchingRunOut, list[str]]:
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    if project.status == "confirmed":
        raise bad_request("ALREADY_CONFIRMED", "이미 팀이 확정된 팀플입니다.")

    participants = PARTICIPANT_SELECTORS[project.matching_type](db, project)
    if len(participants) < 2:
        raise bad_request("NOT_ENOUGH_PARTICIPANTS", "매칭할 학생이 2명 이상이어야 합니다.")

    project.status = "closed"  # 모집 마감
    run = MatchingRun(project_id=project.id)
    db.add(run)
    db.commit()
    return to_out(run, project), participants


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
        plans = PLANNERS[project.matching_type](free, project.team_size, run.seed, settings.matching_time_limit_seconds)
        _set_progress(db, run, "running", 90)

        users = user_repo.get_users(db, participant_ids)
        run.result = {
            "teams": [
                {
                    "number": i + 1,
                    "members": [
                        {"user_id": u, "display_name": users[u].display_name, "has_timetable": u not in missing}
                        for u in plan.member_ids
                    ],
                    "weekly_common_minutes": len(plan.common_slots) * SLOT_MINUTES,
                    "meeting_slots": recommend_meeting_slots(plan.common_slots, project.min_meeting_minutes),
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


def fail_interrupted_runs(db: Session) -> int:
    """서버가 켜질 때: 이전 프로세스에서 돌다 끊긴 매칭을 실패로 바꿔 로딩 화면이 멈추지 않게 한다."""
    runs = db.query(MatchingRun).filter(MatchingRun.status.in_(("queued", "running"))).all()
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
    teams = [ProposedTeam(**t) for t in run.result["teams"]] if run.result else None
    return MatchingRunOut(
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
