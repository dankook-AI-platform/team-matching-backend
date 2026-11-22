from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field

MatchingType = Literal["recruit", "auto"]  # recruit: 모집형(신청자끼리), auto: 자동형(수강생 전체)


class ProjectIn(BaseModel):
    """팀 구성 조건 설정 화면의 입력."""

    title: Annotated[str, Field(min_length=1, max_length=100)]
    course_name: Annotated[str, Field(min_length=1, max_length=100)]  # 자동형은 이 과목을 시간표에 가진 학생이 대상
    matching_type: MatchingType
    team_size: Annotated[int, Field(ge=2, le=20)]
    min_meeting_minutes: Annotated[int, Field(ge=30, le=240)] = 60
    deadline: datetime | None = None  # 모집형 신청 마감


class ProjectOut(ProjectIn):
    id: int
    owner_id: str
    status: str  # open | closed | confirmed
    is_owner: bool
    applicant_count: int  # 모집형 신청자 수 (자동형은 0)
    joined: bool  # 내가 신청했는지 (모집형)
