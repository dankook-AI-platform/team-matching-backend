from datetime import datetime

from pydantic import BaseModel

from app.domains.teams.schemas import MeetingSlot, TeamMemberOut


class ProposedTeam(BaseModel):
    """확정 전 팀 편성안. 학생 원본 시간표 대신 겹치는 시간만 담는다."""

    number: int
    members: list[TeamMemberOut]
    weekly_common_minutes: int
    meeting_slots: list[MeetingSlot]
    common_windows: list[MeetingSlot] = []  # 회의 최소 시간 미만까지 포함한 전원 공통 시간 전부
    missing_roles: list[str] = []


class ExcludedStudent(BaseModel):
    user_id: str
    display_name: str
    reasons: list[str]


class RunConditions(BaseModel):
    team_size: int
    min_meeting_minutes: int


class MatchingRunOut(BaseModel):
    id: int
    project_id: int
    matching_type: str  # recruit | auto
    status: str  # queued | running | done | failed | confirmed
    progress: int  # 0~100, 로딩 화면 표시용
    error_message: str | None
    teams: list[ProposedTeam] | None  # status가 done 이상일 때만
    participants: list[TeamMemberOut] = []  # 매칭 대상
    excluded: list[ExcludedStudent] = []  # 분반 참여자 중 대상에서 빠진 학생과 이유
    conditions: RunConditions | None = None  # 실행 당시 조건
    started_at: datetime | None = None
    preview: bool = False  # 모집을 닫지 않고 돌린 미리 보기 매칭
