from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.domains.common_schemas import HHMM, Day

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class SectionIn(BaseModel):
    """수업·분반 개설 화면의 입력. 수업시간은 선택."""

    course_name: Annotated[Text, Field(max_length=100)]
    section_number: Annotated[Text, Field(max_length=20)]
    semester: Annotated[str, StringConstraints(pattern=r"^\d{4}-[12]$")]  # 예: 2026-2
    instructor: Annotated[str | None, Field(max_length=100)] = None
    day: Day | None = None
    start: HHMM | None = None
    end: HHMM | None = None
    room: Annotated[str | None, Field(max_length=100)] = None
    description: Annotated[str | None, Field(max_length=500)] = None


class SectionOut(SectionIn):
    id: int
    is_owner: bool
    invite_code: str | None  # 개설한 관리자에게만
    invite_expires_at: datetime | None = None  # 개설한 관리자에게만, 비면 만료 없음
    member_count: int


class JoinSectionIn(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]


class StudentOut(BaseModel):
    """관리자 화면의 수강생 한 명. 원본 시간표 대신 매칭 준비 상태만 담는다."""

    user_id: str
    display_name: str
    has_timetable: bool
    share_consent: bool
    has_course: bool  # 이 과목을 시간표에 저장했는지
    applied_project_ids: list[int]  # 이 분반 모집형 팀플 중 신청한 것


class InviteCodeIn(BaseModel):
    expires_in_days: Annotated[int | None, Field(ge=1, le=365)] = None  # 비우면 만료 없음
