from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.errors import AppError, bad_request, forbidden, not_found
from app.domains.projects import repository
from app.domains.sections import service as section_service
from app.domains.projects.schemas import JoinIn, ProjectIn, ProjectOut, ProjectUpdate
from app.models import MatchingRun, Project, ProjectApplicant, User


def get_project_or_404(db: Session, project_id: int) -> Project:
    project = repository.get_project(db, project_id)
    if project is None:
        raise not_found("팀플")
    return project


def require_owner(project: Project, user: User) -> None:
    if project.owner_id != user.id:
        raise forbidden("팀플 관리자만 할 수 있습니다.")


def _current_run(db: Session, project_id: int) -> tuple[MatchingRun | None, MatchingRun | None]:
    """(보여줄 매칭, 확정된 매칭). 확정된 게 있으면 그것, 없으면 가장 최근."""
    runs = repository.list_runs(db, project_id)
    confirmed = next((r for r in runs if r.status == "confirmed"), None)
    return confirmed or (runs[-1] if runs else None), confirmed


def to_out(db: Session, project: Project, user: User) -> ProjectOut:
    run, confirmed = _current_run(db, project.id)
    participants = (run.result or {}).get("participant_ids", []) if run else []
    return ProjectOut(
        section_id=project.section_id,
        run_id=run.id if run else None,
        run_status=run.status if run else None,
        confirmed_run_id=confirmed.id if confirmed else None,
        was_target=user.id in participants,
        target_count=len(participants) if run else None,
        id=project.id,
        owner_id=project.owner_id,
        title=project.title,
        course_name=project.course_name,
        matching_type=project.matching_type,
        team_size=project.team_size,
        min_meeting_minutes=project.min_meeting_minutes,
        deadline=project.deadline,
        roles=project.roles or [],
        status=project.status,
        is_owner=project.owner_id == user.id,
        applicant_count=repository.count_applicants(db, project.id),
        joined=repository.is_applicant(db, project.id, user.id),
        my_role=repository.get_role(db, project.id, user.id),
    )


def require_project_access(db: Session, project: Project, user: User) -> None:
    """분반에 속한 팀플은 그 분반 관리자와 참여 학생만."""
    if project.section_id is not None and project.owner_id != user.id:
        section_service.require_access(db, section_service.get_section_or_404(db, project.section_id), user)


def list_section_projects(db: Session, user: User, section_id: int) -> list[ProjectOut]:
    section = section_service.get_section_or_404(db, section_id)
    section_service.require_access(db, section, user)
    return [to_out(db, p, user) for p in repository.list_section_projects(db, section_id)]


def create_project(db: Session, user: User, body: ProjectIn) -> ProjectOut:
    if body.section_id is not None:
        section_service.require_section_owner(section_service.get_section_or_404(db, body.section_id), user)
    project = Project(owner_id=user.id, **body.model_dump())
    db.add(project)
    db.commit()
    return to_out(db, project, user)


def get_project(db: Session, user: User, project_id: int) -> ProjectOut:
    project = get_project_or_404(db, project_id)
    require_project_access(db, project, user)
    return to_out(db, project, user)


def join_project(db: Session, user: User, project_id: int, body: JoinIn | None = None) -> ProjectOut:
    """모집형 참여 신청. 자동형은 신청 없이 대상이 정해진다."""
    project = get_project_or_404(db, project_id)
    require_project_access(db, project, user)
    if project.matching_type != "recruit":
        raise bad_request("NOT_RECRUIT", "자동형 팀플은 신청 없이 자동으로 포함됩니다.")
    if project.status != "open":
        raise bad_request("RECRUIT_CLOSED", "모집이 마감되었습니다.")
    if project.deadline and _as_utc(project.deadline) < datetime.now(timezone.utc):
        raise bad_request("RECRUIT_CLOSED", "모집이 마감되었습니다.")
    if repository.is_applicant(db, project.id, user.id):
        raise AppError(409, "ALREADY_JOINED", "이미 신청했습니다.")
    db.add(ProjectApplicant(project_id=project.id, user_id=user.id))
    if body and body.role:
        _check_role(project, body.role)
        repository.set_role(db, project.id, user.id, body.role)
    db.commit()
    return to_out(db, project, user)


def cancel_application(db: Session, user: User, project_id: int) -> ProjectOut:
    """모집형 신청 취소. 매칭이 시작되면(모집 마감) 취소할 수 없다."""
    project = get_project_or_404(db, project_id)
    require_project_access(db, project, user)
    if project.status != "open":
        raise bad_request("RECRUIT_CLOSED", "매칭이 시작되어 신청을 취소할 수 없습니다.")
    applicant = db.get(ProjectApplicant, (project.id, user.id))
    if applicant is None:
        raise bad_request("NOT_JOINED", "신청하지 않은 팀플입니다.")
    db.delete(applicant)
    db.commit()
    return to_out(db, project, user)


def update_project(db: Session, user: User, project_id: int, body: ProjectUpdate) -> ProjectOut:
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    if project.status != "open":
        raise bad_request("PROJECT_LOCKED", "매칭을 시작한 팀플은 조건을 바꿀 수 없습니다.")
    for field, value in body.model_dump().items():
        setattr(project, field, value)
    db.commit()
    return to_out(db, project, user)


def set_recruitment(db: Session, user: User, project_id: int, open_: bool) -> ProjectOut:
    """교수가 직접 모집을 마감하거나 다시 연다. 확정됐거나 매칭이 도는 중이면 다시 열 수 없다."""
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    if project.status == "confirmed":
        raise bad_request("ALREADY_CONFIRMED", "이미 팀이 확정된 팀플입니다.")
    if open_ and any(r.status in ("queued", "running") for r in repository.list_runs(db, project.id)):
        raise bad_request("RUN_ACTIVE", "진행 중인 매칭이 끝난 뒤 다시 열 수 있습니다.")
    project.status = "open" if open_ else "closed"
    db.commit()
    return to_out(db, project, user)


def delete_project(db: Session, user: User, project_id: int) -> None:
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    repository.delete_projects(db, [project.id])
    db.commit()


def set_my_role(db: Session, user: User, project_id: int, role: str) -> ProjectOut:
    """역할 고르기·바꾸기. 매칭이 시작되기 전까지만 (자동형은 신청 없이 이걸로 고른다)."""
    project = get_project_or_404(db, project_id)
    require_project_access(db, project, user)
    if project.status != "open":
        raise bad_request("RECRUIT_CLOSED", "매칭이 시작되어 역할을 바꿀 수 없습니다.")
    _check_role(project, role)
    repository.set_role(db, project.id, user.id, role)
    db.commit()
    return to_out(db, project, user)


def _check_role(project: Project, role: str) -> None:
    if not project.roles:
        raise bad_request("ROLES_NOT_SET", "역할 항목이 없는 팀플입니다.")
    if role not in project.roles:
        raise bad_request("INVALID_ROLE", "팀플에 있는 역할 항목 중에서 골라야 합니다.")


def _as_utc(value: datetime) -> datetime:
    # SQLite는 시간대 정보를 버리므로 저장값이 naive면 UTC로 본다
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
