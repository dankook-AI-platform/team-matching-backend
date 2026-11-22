"""여러 도메인이 같이 쓰는 입력 형식."""

from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints, model_validator

from app.matching.common.timegrid import to_minutes

Day = Literal["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
HHMM = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]


class TimeRange(BaseModel):
    day: Day
    start: HHMM
    end: HHMM

    @model_validator(mode="after")
    def _end_after_start(self):
        if to_minutes(self.end) <= to_minutes(self.start):
            raise ValueError("end는 start보다 늦어야 합니다.")
        return self
