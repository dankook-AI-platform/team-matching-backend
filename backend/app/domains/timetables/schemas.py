from typing import Annotated

from pydantic import BaseModel, Field

from app.domains.common_schemas import TimeRange


class DraftEntry(BaseModel):
    """AI 인식 결과 한 칸. 학생이 확인·수정하기 전이라 값이 비어 있을 수 있다."""

    course_name: str | None
    day: str | None
    start: str | None
    end: str | None
    room: str | None
    needs_review: bool


class ParseResultOut(BaseModel):
    semester: str | None
    entries: list[DraftEntry]
    from_cache: bool


class TimetableEntryIn(TimeRange):
    course_name: Annotated[str, Field(min_length=1, max_length=100)]
    room: Annotated[str | None, Field(max_length=100)] = None


class TimetableEntryOut(TimetableEntryIn):
    id: int


class TimetableIn(BaseModel):
    semester: Annotated[str | None, Field(max_length=20)] = None
    share_consent: bool = False  # 자동형 매칭 대상이 되는 데 동의
    entries: list[TimetableEntryIn] = Field(max_length=100)


class TimetableOut(BaseModel):
    semester: str | None
    share_consent: bool
    entries: list[TimetableEntryOut]
