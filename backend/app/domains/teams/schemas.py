from pydantic import BaseModel, Field

from app.domains.common_schemas import TimeRange


class TeamMemberOut(BaseModel):
    user_id: str
    display_name: str
    has_timetable: bool
    role: str | None = None  # 이 팀플에서 고른 역할
    email: str | None = None  # 확정된 팀에서만 채운다 (팀원끼리 연락용)


class MeetingSlot(BaseModel):
    day: str
    start: str
    end: str
    minutes: int


class TeamOut(BaseModel):
    id: int
    number: int
    members: list[TeamMemberOut]
    weekly_common_minutes: int
    meeting_slots: list[MeetingSlot]
    common_windows: list[MeetingSlot] = []  # 회의 최소 시간 미만까지 포함한 전원 공통 시간 전부
    missing_roles: list[str] = []  # 팀플 역할 항목 중 이 팀에 없는 역할
    votes: dict[str, list[str]] = {}  # 회의 후보('MON-16:00-21:00') → 고른 팀원 id
    meeting: TimeRange | None = None  # 팀원들이 정한 정기 회의 시간


class VotesIn(BaseModel):
    slots: list[str] = Field(max_length=20)  # 'MON-16:00-21:00' 형식
