"""수업·분반: 관리자가 열고, 학생은 초대 코드로 참여한다. 팀플은 분반 안에서만 보인다."""

import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, bad_request, forbidden, not_found
from app.domains.projects import repository as project_repo
from app.domains.sections.schemas import SectionIn, SectionOut, StudentOut
from app.domains.timetables import repository as timetable_repo
from app.models import Project, ProjectApplicant, ProjectMemberRole, Section, SectionMember, TimetableEntry, User

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # 헷갈리는 0/O, 1/I 제외


def get_section_or_404(db: Session, section_id: int) -> Section:
    section = db.get(Section, section_id)
    if section is None:
        raise not_found("수업·분반")
    return section


def is_member(db: Session, section_id: int, user_id: str) -> bool:
    return db.get(SectionMember, (section_id, user_id)) is not None


def require_access(db: Session, section: Section, user: User) -> None:
    """분반을 연 관리자나 참여한 학생만."""
    if section.owner_id != user.id and not is_member(db, section.id, user.id):
        raise forbidden("소속 수업·분반에 참여한 학생만 볼 수 있습니다.")


def require_section_owner(section: Section, user: User) -> None:
    if section.owner_id != user.id:
        raise forbidden("이 수업을 관리할 권한이 없습니다.")


def member_ids(db: Session, section_id: int) -> list[str]:
    query = select(SectionMember.user_id).where(SectionMember.section_id == section_id)
    return list(db.scalars(query.order_by(SectionMember.created_at)))


def to_out(db: Session, section: Section, user: User) -> SectionOut:
    owner = section.owner_id == user.id
    count = db.scalar(select(func.count()).where(SectionMember.section_id == section.id))
    return SectionOut(
        **{k: getattr(section, k) for k in SectionIn.model_fields},
        id=section.id,
        is_owner=owner,
        invite_code=section.invite_code if owner else None,
        invite_expires_at=_utc(section.invite_expires_at) if owner else None,
        member_count=count,
    )


def create_section(db: Session, user: User, body: SectionIn) -> SectionOut:
    if not getattr(user, "is_admin", False):
        raise forbidden("수업 개설 권한이 없습니다.")
    if (body.day or body.start or body.end) and not (body.day and body.start and body.end and body.start < body.end):
        raise bad_request("VALIDATION_ERROR", "수업시간을 입력할 경우 요일, 시작 시간, 종료 시간을 모두 확인해 주세요.")
    duplicate = select(Section).where(
        func.lower(func.replace(Section.course_name, " ", "")) == timetable_repo.normalize_course_name(body.course_name),
        func.lower(Section.section_number) == body.section_number.lower(),
        Section.semester == body.semester,
    )
    if db.scalars(duplicate).first():
        raise AppError(409, "SECTION_EXISTS", "같은 학기에 동일한 과목명과 분반이 이미 있습니다.")
    section = Section(owner_id=user.id, invite_code=_new_code(db), **body.model_dump())
    db.add(section)
    db.commit()
    return to_out(db, section, user)


def list_my_sections(db: Session, user: User) -> list[SectionOut]:
    joined = select(SectionMember.section_id).where(SectionMember.user_id == user.id)
    query = select(Section).where((Section.owner_id == user.id) | Section.id.in_(joined)).order_by(Section.id)
    return [to_out(db, s, user) for s in db.scalars(query)]


def preview_invite(db: Session, user: User, code: str) -> SectionOut:
    """참여 전 확인 화면용. 코드가 맞는지와 이미 참여했는지만 본다."""
    section = db.scalars(select(Section).where(Section.invite_code == code.upper())).first()
    if section is None:
        raise AppError(404, "INVITE_NOT_FOUND", "올바르지 않은 초대 코드입니다. 전달받은 코드를 확인해 주세요.")
    if section.invite_expires_at and _utc(section.invite_expires_at) < datetime.now(timezone.utc):
        raise AppError(410, "INVITE_EXPIRED", "만료된 초대 코드입니다. 교수님께 새 코드를 받아 주세요.")
    if section.owner_id == user.id or is_member(db, section.id, user.id):
        raise AppError(409, "ALREADY_JOINED", "이미 참여한 수업·분반입니다. 내 수업에서 확인해 주세요.")
    return to_out(db, section, user)


def join_section(db: Session, user: User, code: str) -> SectionOut:
    section_out = preview_invite(db, user, code)
    db.add(SectionMember(section_id=section_out.id, user_id=user.id))
    db.commit()
    return to_out(db, db.get(Section, section_out.id), user)


def list_students(db: Session, user: User, section_id: int) -> list[StudentOut]:
    section = get_section_or_404(db, section_id)
    require_section_owner(section, user)
    ids = member_ids(db, section_id)
    if not ids:
        return []
    users = {u.id: u for u in db.scalars(select(User).where(User.id.in_(ids)))}
    with_timetable = set(db.scalars(select(TimetableEntry.user_id).where(TimetableEntry.user_id.in_(ids)).distinct()))
    taking = set(timetable_repo.user_ids_taking_course(db, section.course_name))
    applied: dict[str, list[int]] = {u: [] for u in ids}
    query = (
        select(ProjectApplicant.user_id, ProjectApplicant.project_id)
        .join(Project, Project.id == ProjectApplicant.project_id)
        .where(Project.section_id == section_id, ProjectApplicant.user_id.in_(ids))
    )
    for user_id, project_id in db.execute(query):
        applied[user_id].append(project_id)
    return [
        StudentOut(
            user_id=u,
            display_name=users[u].display_name,
            has_timetable=u in with_timetable,
            share_consent=users[u].share_consent,
            has_course=u in taking,
            applied_project_ids=applied[u],
        )
        for u in ids
    ]


def delete_section(db: Session, user: User, section_id: int) -> None:
    """수업 삭제: 그 분반의 팀플·매칭·팀과 참여 기록을 함께 지운다."""
    section = get_section_or_404(db, section_id)
    require_section_owner(section, user)
    project_repo.delete_projects(db, list(db.scalars(select(Project.id).where(Project.section_id == section.id))))
    db.execute(delete(SectionMember).where(SectionMember.section_id == section.id))
    db.delete(section)
    db.commit()


def leave_section(db: Session, user: User, section_id: int) -> None:
    section = get_section_or_404(db, section_id)
    if not is_member(db, section.id, user.id):
        raise bad_request("NOT_JOINED", "참여하지 않은 수업입니다.")
    _remove_member(db, section.id, user.id)


def remove_student(db: Session, user: User, section_id: int, student_id: str) -> None:
    section = get_section_or_404(db, section_id)
    require_section_owner(section, user)
    if not is_member(db, section.id, student_id):
        raise not_found("수강생")
    _remove_member(db, section.id, student_id)


def _remove_member(db: Session, section_id: int, user_id: str) -> None:
    """분반에서 빠지면 아직 매칭 전인 팀플의 신청·역할도 함께 지운다. 확정된 팀 기록은 남긴다."""
    open_projects = select(Project.id).where(Project.section_id == section_id, Project.status == "open")
    db.execute(delete(ProjectApplicant).where(ProjectApplicant.user_id == user_id, ProjectApplicant.project_id.in_(open_projects)))
    db.execute(delete(ProjectMemberRole).where(ProjectMemberRole.user_id == user_id, ProjectMemberRole.project_id.in_(open_projects)))
    db.execute(delete(SectionMember).where(SectionMember.section_id == section_id, SectionMember.user_id == user_id))
    db.commit()


def reissue_invite_code(db: Session, user: User, section_id: int, expires_in_days: int | None) -> SectionOut:
    """새 코드를 만들면 예전 코드는 바로 못 쓴다 (코드가 밖으로 퍼졌을 때). 이미 참여한 학생은 그대로."""
    section = get_section_or_404(db, section_id)
    require_section_owner(section, user)
    section.invite_code = _new_code(db)
    section.invite_expires_at = datetime.now(timezone.utc) + timedelta(days=expires_in_days) if expires_in_days else None
    db.commit()
    return to_out(db, section, user)


def _utc(value: datetime | None) -> datetime | None:
    # SQLite는 시간대 정보를 버리므로 저장값이 naive면 UTC로 본다
    return value.replace(tzinfo=value.tzinfo or timezone.utc) if value else None


def _new_code(db: Session) -> str:
    while True:
        code = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(8))
        if not db.scalars(select(Section.id).where(Section.invite_code == code)).first():
            return code
