from sqlalchemy.orm import Session

from app.domains.timetables import repository as timetable_repo
from app.domains.users import repository
from app.domains.users.schemas import BusyIntervalOut, BusyIntervalsIn, UserOut
from app.models import BusyInterval, User


def get_me(db: Session, user: User) -> UserOut:
    return UserOut(
        id=user.id,
        display_name=user.display_name,
        has_timetable=timetable_repo.has_timetable(db, user.id),
        share_consent=user.share_consent,
        email=getattr(user, "email", None),
        is_admin=getattr(user, "is_admin", False),
    )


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
