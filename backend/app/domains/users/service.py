import secrets
from datetime import datetime, timezone

from sqlalchemy import select

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import bad_request

from app.domains.timetables import repository as timetable_repo
from app.domains.users import repository
from app.domains.users.schemas import BusyIntervalOut, BusyIntervalsIn, NotificationOut, UserOut
from app.models import BusyInterval, MatchingRun, Project, SectionMember, Team, TeamMember, User


def get_me(db: Session, user: User) -> UserOut:
    return UserOut(
        id=user.id,
        display_name=user.display_name,
        has_timetable=timetable_repo.has_timetable(db, user.id),
        share_consent=user.share_consent,
        email=getattr(user, "email", None),
        is_admin=getattr(user, "is_admin", False),
    )


def become_professor(db: Session, user: User, code: str) -> UserOut:
    """교수자 인증 코드가 맞으면 이 계정을 교수자(관리자)로 바꾼다. 배포 설정을 바꾸지 않고 교수자를 늘리는 방법."""
    expected = get_settings().professor_code
    if not expected:
        raise bad_request("PROFESSOR_CODE_DISABLED", "교수자 인증이 설정되지 않았습니다. 운영자에게 문의해 주세요.")
    if not secrets.compare_digest(code.strip(), expected):
        raise bad_request("PROFESSOR_CODE_INVALID", "교수자 인증 코드가 올바르지 않습니다.")
    user.role = "professor"
    db.commit()
    user.is_admin = True
    return get_me(db, user)


def get_busy_intervals(db: Session, user: User) -> list[BusyIntervalOut]:
    return [
        BusyIntervalOut(id=b.id, label=b.label, type=b.type or "other", memo=b.memo or "", day=b.day, start=b.start, end=b.end)
        for b in repository.list_busy_intervals(db, user.id)
    ]


def replace_busy_intervals(db: Session, user: User, body: BusyIntervalsIn) -> list[BusyIntervalOut]:
    rows = [BusyInterval(user_id=user.id, **i.model_dump()) for i in body.intervals]
    repository.replace_busy_intervals(db, user.id, rows)
    db.commit()
    return get_busy_intervals(db, user)


_LONG_AGO = datetime(2000, 1, 1, tzinfo=timezone.utc)


def _utc(value: datetime | None) -> datetime | None:
    return value.replace(tzinfo=value.tzinfo or timezone.utc) if value else None


def list_notifications(db: Session, user: User, limit: int = 20) -> list[NotificationOut]:
    """따로 알림 표를 두지 않고 지금 상태에서 만든다: 내 팀 배정, 내 수업의 새 팀플, (교수) 확정을 기다리는 매칭 결과."""
    items: list[tuple[str, str, str, datetime | None]] = []
    mine = select(Team, Project).join(Project, Project.id == Team.project_id).join(TeamMember, TeamMember.team_id == Team.id)
    for team, project in db.execute(mine.where(TeamMember.user_id == user.id)):
        items.append(("team", f"{project.title}: {team.number}팀이 배정되었어요. 팀원과 회의 시간을 정해 보세요.", f"/teams/{team.id}", team.created_at))
    joined = select(SectionMember.section_id).where(SectionMember.user_id == user.id)
    for project in db.scalars(select(Project).where(Project.section_id.in_(joined), Project.owner_id != user.id)):
        items.append(("project", f"새 팀플이 열렸어요: {project.title}", f"/projects/{project.id}", project.created_at))
    done = select(MatchingRun, Project).join(Project, Project.id == MatchingRun.project_id)
    for run, project in db.execute(done.where(Project.owner_id == user.id, MatchingRun.status == "done")):
        items.append(("matching", f"{project.title} 매칭 결과가 나왔어요. 검토 후 확정해 주세요.", f"/matching-runs/{run.id}", run.created_at))

    seen = _utc(user.notifications_seen_at)
    items.sort(key=lambda i: _utc(i[3]) or _LONG_AGO, reverse=True)
    return [
        NotificationOut(kind=k, message=m, link=link, at=_utc(at), unread=seen is None or (_utc(at) or _LONG_AGO) > seen)
        for k, m, link, at in items[:limit]
    ]


def mark_notifications_read(db: Session, user: User) -> None:
    user.notifications_seen_at = datetime.now(timezone.utc)
    db.commit()
