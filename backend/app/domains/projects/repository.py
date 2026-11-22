from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Project, ProjectApplicant


def get_project(db: Session, project_id: int) -> Project | None:
    return db.get(Project, project_id)


def count_applicants(db: Session, project_id: int) -> int:
    return db.scalar(select(func.count()).where(ProjectApplicant.project_id == project_id))


def list_applicant_ids(db: Session, project_id: int) -> list[str]:
    query = select(ProjectApplicant.user_id).where(ProjectApplicant.project_id == project_id)
    return list(db.scalars(query.order_by(ProjectApplicant.created_at)))


def is_applicant(db: Session, project_id: int, user_id: str) -> bool:
    return db.get(ProjectApplicant, (project_id, user_id)) is not None
