from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator

MatchingType = Literal["recruit", "auto"]  # recruit: 모집형(신청자끼리), auto: 자동형(수강생 전체)
RoleName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]


class ProjectIn(BaseModel):
    """팀 구성 조건 설정 화면의 입력."""

    title: Annotated[str, Field(min_length=1, max_length=100)]
    course_name: Annotated[str, Field(min_length=1, max_length=100)]  # 자동형은 이 과목을 시간표에 가진 학생이 대상
    matching_type: MatchingType
    team_size: Annotated[int, Field(ge=2, le=20)]
    min_meeting_minutes: Annotated[int, Field(ge=30, le=240)] = 60
    deadline: datetime | None = None  # 모집형 신청 마감
    roles: Annotated[list[RoleName], Field(max_length=8)] = []  # 학생이 고를 역할 항목. 비우면 공강만 봄
    section_id: int | None = None  # 소속 수업·분반. 있으면 그 분반 관리자만 열고, 참여자만 본다

    @field_validator("roles")
    @classmethod
    def _unique_roles(cls, roles: list[str]) -> list[str]:
        if len(set(roles)) != len(roles):
            raise ValueError("역할 항목이 중복되었습니다.")
        return roles


class ProjectUpdate(BaseModel):
    """모집 중(매칭 전)에만 바꿀 수 있는 조건. 유형·분반·역할 항목은 바꾸지 않는다."""

    title: Annotated[str, Field(min_length=1, max_length=100)]
    team_size: Annotated[int, Field(ge=2, le=20)]
    min_meeting_minutes: Annotated[int, Field(ge=30, le=240)] = 60
    deadline: datetime | None = None


class RecruitmentIn(BaseModel):
    open: bool


class RoleIn(BaseModel):
    role: RoleName


class JoinIn(BaseModel):
    role: RoleName | None = None  # 역할 항목이 있는 팀플이면 신청하면서 고를 수 있다


class ProjectOut(ProjectIn):
    id: int
    owner_id: str
    status: str  # open | closed | confirmed
    is_owner: bool
    applicant_count: int  # 모집형 신청자 수 (자동형은 0)
    joined: bool  # 내가 신청했는지 (모집형)
    my_role: str | None  # 이 팀플에서 내가 고른 역할
    run_id: int | None = None  # 확정된 매칭, 없으면 가장 최근 매칭
    run_status: str | None = None
    confirmed_run_id: int | None = None
    was_target: bool = False  # 그 매칭의 대상이었는지 (나)
    target_count: int | None = None  # 그 매칭의 대상 인원
