import secrets

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import bad_request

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
