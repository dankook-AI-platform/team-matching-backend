from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.projects import service as project_service
from app.domains.projects.schemas import ProjectOut
from app.domains.sections import service
from app.domains.sections.schemas import JoinSectionIn, SectionIn, SectionOut, StudentOut
from app.models import User

router = APIRouter(prefix="/sections", tags=["sections"])


@router.post("", response_model=ApiResponse[SectionOut], status_code=201, summary="수업·분반 개설 (관리자)")
def create_section(body: SectionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.create_section(db, user, body))


@router.get("", response_model=ApiResponse[list[SectionOut]], summary="내 수업 (개설했거나 참여한 분반)")
def list_my_sections(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_my_sections(db, user))


@router.get("/invites/{code}", response_model=ApiResponse[SectionOut], summary="초대 코드 확인 (참여 전)")
def preview_invite(code: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.preview_invite(db, user, code.strip()))


@router.post("/join", response_model=ApiResponse[SectionOut], summary="초대 코드로 수업 참여")
def join_section(body: JoinSectionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.join_section(db, user, body.code))


@router.get("/{section_id}/students", response_model=ApiResponse[list[StudentOut]], summary="수강생과 매칭 준비 상태 (관리자)")
def list_students(section_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_students(db, user, section_id))


@router.get("/{section_id}/projects", response_model=ApiResponse[list[ProjectOut]], summary="분반의 팀플 목록")
def list_section_projects(section_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(project_service.list_section_projects(db, user, section_id))
