from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.projects import service
from app.domains.projects.schemas import JoinIn, ProjectIn, ProjectOut, RoleIn
from app.models import User

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post("", response_model=ApiResponse[ProjectOut], status_code=201, summary="팀플 개설 (팀 구성 조건 설정)")
def create_project(body: ProjectIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.create_project(db, user, body))


@router.get("/{project_id}", response_model=ApiResponse[ProjectOut], summary="팀플 상세")
def get_project(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_project(db, user, project_id))


@router.post("/{project_id}/join", response_model=ApiResponse[ProjectOut], summary="팀플 참여 신청 (모집형 전용, 역할 선택 가능)")
def join_project(
    project_id: int, body: JoinIn | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    return ok(service.join_project(db, user, project_id, body))


@router.put("/{project_id}/my-role", response_model=ApiResponse[ProjectOut], summary="이 팀플에서 내 역할 고르기·바꾸기")
def set_my_role(project_id: int, body: RoleIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.set_my_role(db, user, project_id, body.role))
