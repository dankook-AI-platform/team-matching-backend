"""확정된 팀 조회와 회의 시간 추천. 회의 시간은 조회할 때 팀원의 최신 시간표로 다시 계산한다."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import forbidden, not_found
from app.domains.projects import repository as project_repo
from app.domains.projects.service import get_project_or_404
from app.domains.teams.schemas import MeetingSlot, TeamMemberOut, TeamOut
from app.domains.timetables.service import free_slots_by_user
from app.domains.users import repository as user_repo
from app.matching.common.availability import common_free
from app.matching.common.meeting_slots import common_windows, recommend_meeting_slots
from app.matching.common.timegrid import SLOT_MINUTES
from app.models import Project, Team, TeamMember, User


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
    )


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
