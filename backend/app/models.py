"""DB 테이블 정의. 도메인별로 묶어 두었다."""

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ── 사용자 ──────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # Supabase Auth 사용자 id
    display_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)  # 확정된 팀원끼리 연락용 (토큰에서 갱신)
    role: Mapped[str | None] = mapped_column(String(20), nullable=True)  # "professor": 교수자 인증 코드로 승격
    notifications_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)  # 알림을 마지막으로 연 때
    timetable_semester: Mapped[str | None] = mapped_column(String(20), nullable=True)
    share_consent: Mapped[bool] = mapped_column(Boolean, default=False)  # 자동형 매칭 대상이 되는 데 동의
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ── 시간표 ──────────────────────────────────────────────
class TimetableEntry(Base):
    """학생이 확인하고 저장한 수업 한 칸. 여러 요일 수업은 요일마다 한 행."""

    __tablename__ = "timetable_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    course_name: Mapped[str] = mapped_column(String(100), index=True)
    day: Mapped[str] = mapped_column(String(3))  # MON..SUN
    start: Mapped[str] = mapped_column(String(5))  # HH:MM
    end: Mapped[str] = mapped_column(String(5))
    room: Mapped[str | None] = mapped_column(String(100), nullable=True)


class BusyInterval(Base):
    """아르바이트·통학처럼 수업 외에 안 되는 시간."""

    __tablename__ = "busy_intervals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(50))
    type: Mapped[str | None] = mapped_column(String(20), nullable=True, default="other")  # 화면 색 구분 (work, commute 등)
    memo: Mapped[str | None] = mapped_column(String(200), nullable=True, default="")
    day: Mapped[str] = mapped_column(String(3))
    start: Mapped[str] = mapped_column(String(5))
    end: Mapped[str] = mapped_column(String(5))


class TimetableParseCache(Base):
    """같은 이미지를 다시 분석하지 않기 위한 결과 캐시. 원본 이미지는 저장하지 않는다."""

    __tablename__ = "timetable_parse_cache"

    image_sha256: Mapped[str] = mapped_column(String(64), primary_key=True)
    result: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ── 수업·분반 ───────────────────────────────────────────
class Section(Base):
    """관리자가 연 수업·분반. 학생은 초대 코드로 참여한다."""

    __tablename__ = "sections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    course_name: Mapped[str] = mapped_column(String(100))
    section_number: Mapped[str] = mapped_column(String(20))
    semester: Mapped[str] = mapped_column(String(20))  # 예: 2026-2
    instructor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    day: Mapped[str | None] = mapped_column(String(3), nullable=True)
    start: Mapped[str | None] = mapped_column(String(5), nullable=True)
    end: Mapped[str | None] = mapped_column(String(5), nullable=True)
    room: Mapped[str | None] = mapped_column(String(100), nullable=True)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    invite_code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    invite_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)  # 비면 만료 없음
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class SectionMember(Base):
    __tablename__ = "section_members"

    section_id: Mapped[int] = mapped_column(ForeignKey("sections.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ── 팀플 ────────────────────────────────────────────────
class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)  # 관리자(개설자)
    section_id: Mapped[int | None] = mapped_column(ForeignKey("sections.id", ondelete="CASCADE"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(100))
    course_name: Mapped[str] = mapped_column(String(100))
    matching_type: Mapped[str] = mapped_column(String(10))  # recruit | auto
    team_size: Mapped[int] = mapped_column(Integer)
    min_meeting_minutes: Mapped[int] = mapped_column(Integer, default=60)
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(10), default="open")  # open | closed | confirmed
    roles: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)  # 역할 항목 (예: 개발, 디자인). 비면 역할 균형 안 함
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ProjectApplicant(Base):
    """모집형 팀플 참여 신청자."""

    __tablename__ = "project_applicants"

    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ProjectMemberRole(Base):
    """팀플마다 학생이 고른 역할 (모집형·자동형 공통)."""

    __tablename__ = "project_member_roles"

    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role: Mapped[str] = mapped_column(String(20))


# ── 매칭 ────────────────────────────────────────────────
class MatchingRun(Base):
    __tablename__ = "matching_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(10), default="queued")  # queued | running | done | failed | confirmed
    progress: Mapped[int] = mapped_column(Integer, default=0)
    seed: Mapped[int] = mapped_column(Integer, default=42)
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    error_message: Mapped[str | None] = mapped_column(String(300), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


# ── 확정된 팀 ───────────────────────────────────────────
class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), index=True)
    matching_run_id: Mapped[int] = mapped_column(ForeignKey("matching_runs.id"))
    number: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, default=_now)  # 확정 시각 (알림용)
    # 팀원들이 정한 정기 회의 시간 (비면 아직 못 정함)
    meeting_day: Mapped[str | None] = mapped_column(String(3), nullable=True)
    meeting_start: Mapped[str | None] = mapped_column(String(5), nullable=True)
    meeting_end: Mapped[str | None] = mapped_column(String(5), nullable=True)


class PeerReview(Base):
    """팀원 기여도 평가. 평가한 사람은 자기가 준 평가만, 담당 교수는 전체를 본다. 받은 사람은 볼 수 없다."""

    __tablename__ = "peer_reviews"

    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    reviewer_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    reviewee_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    score: Mapped[int] = mapped_column(Integer)  # 1~5
    comment: Mapped[str | None] = mapped_column(String(500), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class TeamMeetingVote(Base):
    """팀원이 '이 시간 좋아요'로 고른 회의 후보. slot = 'MON-16:00-21:00'"""

    __tablename__ = "team_meeting_votes"

    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    slot: Mapped[str] = mapped_column(String(20), primary_key=True)


class TeamMember(Base):
    __tablename__ = "team_members"

    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
