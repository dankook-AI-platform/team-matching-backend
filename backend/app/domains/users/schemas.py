from typing import Annotated

from pydantic import BaseModel, Field

from app.domains.common_schemas import TimeRange


class UserOut(BaseModel):
    id: str
    display_name: str
    has_timetable: bool
    share_consent: bool


class BusyIntervalIn(TimeRange):
    label: Annotated[str, Field(min_length=1, max_length=50)]  # 예: 아르바이트, 통학


class BusyIntervalOut(BusyIntervalIn):
    id: int


class BusyIntervalsIn(BaseModel):
    intervals: list[BusyIntervalIn] = Field(max_length=50)
