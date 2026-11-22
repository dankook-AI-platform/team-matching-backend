from pydantic import BaseModel

from app.domains.teams.schemas import MeetingSlot, TeamMemberOut


class ProposedTeam(BaseModel):
    """확정 전 팀 편성안. 학생 원본 시간표 대신 겹치는 시간만 담는다."""

    number: int
    members: list[TeamMemberOut]
    weekly_common_minutes: int
    meeting_slots: list[MeetingSlot]


class MatchingRunOut(BaseModel):
    id: int
    project_id: int
    matching_type: str  # recruit | auto
    status: str  # queued | running | done | failed | confirmed
    progress: int  # 0~100, 로딩 화면 표시용
    error_message: str | None
    teams: list[ProposedTeam] | None  # status가 done 이상일 때만
