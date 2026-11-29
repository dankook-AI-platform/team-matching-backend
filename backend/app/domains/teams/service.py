"""확정된 팀 조회와 회의 시간 추천. 회의 시간은 조회할 때 팀원의 최신 시간표로 다시 계산한다."""

import re

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import bad_request, forbidden, not_found
from app.domains.common_schemas import TimeRange
from app.domains.projects import repository as project_repo
from app.domains.projects.service import get_project_or_404
from app.domains.teams.schemas import MeetingSlot, TeamMemberOut, TeamOut
from app.domains.timetables.service import free_slots_by_user
from app.domains.users import repository as user_repo
from app.matching.common.availability import common_free
from app.matching.common.meeting_slots import common_windows, recommend_meeting_slots
from app.matching.common.timegrid import SLOT_MINUTES
from app.models import Project, Team, TeamMeetingVote, TeamMember, User


def _member_ids(db: Session, team_id: int) -> list[str]:
    return sorted(db.scalars(select(TeamMember.user_id).where(TeamMember.team_id == team_id)))


def _build(db: Session, team: Team, project: Project) -> TeamOut:
    member_ids = _member_ids(db, team.id)
    free, missing = free_slots_by_user(db, member_ids)
    users = user_repo.get_users(db, member_ids)
    common = common_free(free.values())
    roles = project_repo.roles_of(db, project.id, member_ids)
    return TeamOut(
        id=team.id,
        number=team.number,
        members=[
            TeamMemberOut(
                user_id=u, display_name=users[u].display_name, has_timetable=u not in missing, role=roles.get(u), email=users[u].email
            )
            for u in member_ids
        ],
        weekly_common_minutes=len(common) * SLOT_MINUTES,
        meeting_slots=[MeetingSlot(**s) for s in recommend_meeting_slots(common, project.min_meeting_minutes)],
        common_windows=[MeetingSlot(**s) for s in common_windows(common)],
        missing_roles=[r for r in project.roles or [] if r not in roles.values()],
        votes=_votes(db, team.id),
        meeting=TimeRange(day=team.meeting_day, start=team.meeting_start, end=team.meeting_end) if team.meeting_day else None,
    )


def _votes(db: Session, team_id: int) -> dict[str, list[str]]:
    votes: dict[str, list[str]] = {}
    for v in db.scalars(select(TeamMeetingVote).where(TeamMeetingVote.team_id == team_id)):
        votes.setdefault(v.slot, []).append(v.user_id)
    return votes


def _member_team(db: Session, user: User, team_id: int) -> Team:
    team = db.get(Team, team_id)
    if team is None:
        raise not_found("팀")
    if user.id not in _member_ids(db, team.id):
        raise forbidden("팀원만 할 수 있습니다.")
    return team


_SLOT = re.compile(r"^(MON|TUE|WED|THU|FRI|SAT|SUN)-([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$")


def set_votes(db: Session, user: User, team_id: int, slots: list[str]) -> TeamOut:
    """내가 좋다고 고른 회의 후보를 통째로 바꾼다."""
    team = _member_team(db, user, team_id)
    if any(not _SLOT.match(s) for s in slots):
        raise bad_request("INVALID_SLOT", "회의 후보 형식이 올바르지 않습니다.")
    db.execute(delete(TeamMeetingVote).where(TeamMeetingVote.team_id == team.id, TeamMeetingVote.user_id == user.id))
    db.add_all(TeamMeetingVote(team_id=team.id, user_id=user.id, slot=s) for s in set(slots))
    db.commit()
    return _build(db, team, get_project_or_404(db, team.project_id))


def set_meeting(db: Session, user: User, team_id: int, meeting: TimeRange | None) -> TeamOut:
    """팀원 누구나 정기 회의 시간을 정하거나(None이면) 비운다."""
    team = _member_team(db, user, team_id)
    team.meeting_day, team.meeting_start, team.meeting_end = (meeting.day, meeting.start, meeting.end) if meeting else (None, None, None)
    db.commit()
    return _build(db, team, get_project_or_404(db, team.project_id))


def list_project_teams(db: Session, user: User, project_id: int) -> list[TeamOut]:
    """관리자는 전체 팀, 학생은 자기 팀만."""
    project = get_project_or_404(db, project_id)
    teams = db.scalars(select(Team).where(Team.project_id == project_id).order_by(Team.number)).all()
    if project.owner_id != user.id:
        teams = [t for t in teams if user.id in _member_ids(db, t.id)]
    return [_build(db, t, project) for t in teams]


def get_team(db: Session, user: User, team_id: int) -> TeamOut:
    team = db.get(Team, team_id)
    if team is None:
        raise not_found("팀")
    project = get_project_or_404(db, team.project_id)
    if project.owner_id != user.id and user.id not in _member_ids(db, team.id):
        raise forbidden("팀원 또는 관리자만 볼 수 있습니다.")
    return _build(db, team, project)
