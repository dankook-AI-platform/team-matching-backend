from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import BusyInterval, User


def get_users(db: Session, user_ids: list[str]) -> dict[str, User]:
    users = db.scalars(select(User).where(User.id.in_(user_ids))).all()
    return {u.id: u for u in users}


def list_busy_intervals(db: Session, user_id: str) -> list[BusyInterval]:
    return list(db.scalars(select(BusyInterval).where(BusyInterval.user_id == user_id).order_by(BusyInterval.id)))


def list_busy_intervals_for(db: Session, user_ids: list[str]) -> list[BusyInterval]:
    return list(db.scalars(select(BusyInterval).where(BusyInterval.user_id.in_(user_ids))))


def replace_busy_intervals(db: Session, user_id: str, intervals: list[BusyInterval]) -> None:
    db.execute(delete(BusyInterval).where(BusyInterval.user_id == user_id))
    db.add_all(intervals)
