from pydantic import BaseModel


class TeamMemberOut(BaseModel):
    user_id: str
    display_name: str
    has_timetable: bool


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
