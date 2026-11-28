from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import MatchingRun, Project, ProjectApplicant, ProjectMemberRole


def get_project(db: Session, project_id: int) -> Project | None:
    return db.get(Project, project_id)


def count_applicants(db: Session, project_id: int) -> int:
    return db.scalar(select(func.count()).where(ProjectApplicant.project_id == project_id))


def list_applicant_ids(db: Session, project_id: int) -> list[str]:
    query = select(ProjectApplicant.user_id).where(ProjectApplicant.project_id == project_id)
    return list(db.scalars(query.order_by(ProjectApplicant.created_at)))


def is_applicant(db: Session, project_id: int, user_id: str) -> bool:
    return db.get(ProjectApplicant, (project_id, user_id)) is not None


def get_role(db: Session, project_id: int, user_id: str) -> str | None:
    row = db.get(ProjectMemberRole, (project_id, user_id))
    return row.role if row else None


def set_role(db: Session, project_id: int, user_id: str, role: str) -> None:
    row = db.get(ProjectMemberRole, (project_id, user_id))
    if row:
        row.role = role
    else:
        db.add(ProjectMemberRole(project_id=project_id, user_id=user_id, role=role))


def roles_of(db: Session, project_id: int, user_ids: list[str]) -> dict[str, str]:
    """역할을 고른 학생만 담는다."""
    query = select(ProjectMemberRole).where(ProjectMemberRole.project_id == project_id, ProjectMemberRole.user_id.in_(user_ids))
    return {row.user_id: row.role for row in db.scalars(query)}


def list_section_projects(db: Session, section_id: int) -> list[Project]:
    return list(db.scalars(select(Project).where(Project.section_id == section_id).order_by(Project.id)))


def list_runs(db: Session, project_id: int) -> list[MatchingRun]:
    return list(db.scalars(select(MatchingRun).where(MatchingRun.project_id == project_id).order_by(MatchingRun.id)))
