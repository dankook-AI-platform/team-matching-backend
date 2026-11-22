from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.errors import AppError, bad_request, forbidden, not_found
from app.domains.projects import repository
from app.domains.projects.schemas import ProjectIn, ProjectOut
from app.models import Project, ProjectApplicant, User


def get_project_or_404(db: Session, project_id: int) -> Project:
    project = repository.get_project(db, project_id)
    if project is None:
        raise not_found("팀플")
    return project


def require_owner(project: Project, user: User) -> None:
    if project.owner_id != user.id:
        raise forbidden("팀플 관리자만 할 수 있습니다.")


def to_out(db: Session, project: Project, user: User) -> ProjectOut:
    return ProjectOut(
        id=project.id,
        owner_id=project.owner_id,
        title=project.title,
        course_name=project.course_name,
        matching_type=project.matching_type,
        team_size=project.team_size,
        min_meeting_minutes=project.min_meeting_minutes,
        deadline=project.deadline,
        status=project.status,
        is_owner=project.owner_id == user.id,
        applicant_count=repository.count_applicants(db, project.id),
        joined=repository.is_applicant(db, project.id, user.id),
    )


def create_project(db: Session, user: User, body: ProjectIn) -> ProjectOut:
    project = Project(owner_id=user.id, **body.model_dump())
    db.add(project)
    db.commit()
    return to_out(db, project, user)


def get_project(db: Session, user: User, project_id: int) -> ProjectOut:
    return to_out(db, get_project_or_404(db, project_id), user)


def join_project(db: Session, user: User, project_id: int) -> ProjectOut:
    """모집형 참여 신청. 자동형은 신청 없이 대상이 정해진다."""
    project = get_project_or_404(db, project_id)
    if project.matching_type != "recruit":
        raise bad_request("NOT_RECRUIT", "자동형 팀플은 신청 없이 자동으로 포함됩니다.")
    if project.status != "open":
        raise bad_request("RECRUIT_CLOSED", "모집이 마감되었습니다.")
    if project.deadline and _as_utc(project.deadline) < datetime.now(timezone.utc):
        raise bad_request("RECRUIT_CLOSED", "모집이 마감되었습니다.")
    if repository.is_applicant(db, project.id, user.id):
        raise AppError(409, "ALREADY_JOINED", "이미 신청했습니다.")
    db.add(ProjectApplicant(project_id=project.id, user_id=user.id))
    db.commit()
    return to_out(db, project, user)


def _as_utc(value: datetime) -> datetime:
    # SQLite는 시간대 정보를 버리므로 저장값이 naive면 UTC로 본다
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
