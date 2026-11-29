from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.projects import service
from app.domains.projects.schemas import JoinIn, ProjectIn, ProjectOut, ProjectUpdate, RecruitmentIn, RoleIn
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


@router.delete("/{project_id}/join", response_model=ApiResponse[ProjectOut], summary="팀플 참여 신청 취소 (모집 중에만)")
def cancel_application(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.cancel_application(db, user, project_id))


@router.put("/{project_id}", response_model=ApiResponse[ProjectOut], summary="팀플 조건 수정 (관리자, 매칭 전)")
def update_project(project_id: int, body: ProjectUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.update_project(db, user, project_id, body))


@router.delete("/{project_id}", response_model=ApiResponse[bool], summary="팀플 삭제 (관리자)")
def delete_project(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service.delete_project(db, user, project_id)
    return ok(True)


@router.put("/{project_id}/recruitment", response_model=ApiResponse[ProjectOut], summary="모집 마감·다시 열기 (관리자)")
def set_recruitment(project_id: int, body: RecruitmentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.set_recruitment(db, user, project_id, body.open))
