from sqlalchemy import delete, exists, func, select
from sqlalchemy.orm import Session

from app.models import TimetableEntry, TimetableParseCache


def has_timetable(db: Session, user_id: str) -> bool:
    return db.scalar(select(exists().where(TimetableEntry.user_id == user_id)))


def list_entries(db: Session, user_id: str) -> list[TimetableEntry]:
    query = select(TimetableEntry).where(TimetableEntry.user_id == user_id)
    return list(db.scalars(query.order_by(TimetableEntry.day, TimetableEntry.start)))


def list_entries_for(db: Session, user_ids: list[str]) -> list[TimetableEntry]:
    return list(db.scalars(select(TimetableEntry).where(TimetableEntry.user_id.in_(user_ids))))


def replace_entries(db: Session, user_id: str, entries: list[TimetableEntry]) -> None:
    db.execute(delete(TimetableEntry).where(TimetableEntry.user_id == user_id))
    db.add_all(entries)


def normalize_course_name(name: str) -> str:
    return name.replace(" ", "").lower()


def user_ids_taking_course(db: Session, course_name: str) -> list[str]:
    """과목명이 같은(공백·대소문자 무시) 수업을 시간표에 저장한 사용자."""
    normalized = func.lower(func.replace(TimetableEntry.course_name, " ", ""))
    query = select(TimetableEntry.user_id).where(normalized == normalize_course_name(course_name)).distinct()
    return list(db.scalars(query))


def get_cached_parse(db: Session, image_sha256: str) -> dict | None:
    row = db.get(TimetableParseCache, image_sha256)
    return row.result if row else None


def save_cached_parse(db: Session, image_sha256: str, result: dict) -> None:
    db.merge(TimetableParseCache(image_sha256=image_sha256, result=result))
