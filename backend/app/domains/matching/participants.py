"""매칭 대상 선정. 모집형과 자동형이 갈리는 첫 번째 지점."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domains.projects import repository as project_repo
from app.domains.timetables import repository as timetable_repo
from app.models import Project, User


def recruit_participants(db: Session, project: Project) -> list[str]:
    """모집형: 참여 신청한 학생 (시간표가 없으면 남는 자리에 배정)."""
    return project_repo.list_applicant_ids(db, project.id)


def auto_participants(db: Session, project: Project) -> list[str]:
    """자동형: 이 과목을 시간표에 저장하고 시간표 공유에 동의한 학생 전원."""
    taking = timetable_repo.user_ids_taking_course(db, project.course_name)
    if not taking:
        return []
    query = select(User.id).where(User.id.in_(taking), User.share_consent.is_(True))
    return sorted(db.scalars(query))


PARTICIPANT_SELECTORS = {
    "recruit": recruit_participants,
    "auto": auto_participants,
}
