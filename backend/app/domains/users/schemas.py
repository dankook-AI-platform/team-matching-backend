from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field

from app.domains.common_schemas import TimeRange


class UserOut(BaseModel):
    id: str
    display_name: str
    has_timetable: bool
    share_consent: bool
    email: str | None = None
    is_admin: bool = False  # 수업을 열 수 있는 관리자(교수자)


class ProfessorCodeIn(BaseModel):
    code: Annotated[str, Field(min_length=1, max_length=100)]


class BusyIntervalIn(TimeRange):
    label: Annotated[str, Field(min_length=1, max_length=50)]  # 예: 아르바이트, 통학
    type: Annotated[str, Field(max_length=20)] = "other"  # 화면 색 구분
    memo: Annotated[str, Field(max_length=200)] = ""


class BusyIntervalOut(BusyIntervalIn):
    id: int


class BusyIntervalsIn(BaseModel):
    intervals: list[BusyIntervalIn] = Field(max_length=50)


class NotificationOut(BaseModel):
    kind: str  # team | project | matching
    message: str
    link: str  # 눌렀을 때 갈 화면 주소
    at: datetime | None
    unread: bool
