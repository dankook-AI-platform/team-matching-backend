from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.matching import service
from app.domains.matching.schemas import MatchingRunOut
from app.domains.teams.schemas import TeamOut
from app.models import User

router = APIRouter(tags=["matching"])


@router.post(
    "/projects/{project_id}/matching-runs",
    response_model=ApiResponse[MatchingRunOut],
    status_code=202,
    summary="매칭 실행 요청 (관리자). 바로 run id를 돌려주고 계산은 뒤에서 진행",
)
def start_matching(
    project_id: int,
    background: BackgroundTasks,
    preview: bool = False,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    run, participant_ids = service.start_run(db, user, project_id, preview)
    background.add_task(service.execute_run, run.id, participant_ids)
    return ok(run)


@router.get("/projects/{project_id}/matching-runs", response_model=ApiResponse[list[MatchingRunOut]], summary="팀플의 매칭 실행 기록 (관리자)")
def list_matching_runs(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_runs(db, user, project_id))


@router.get("/matching-runs/{run_id}", response_model=ApiResponse[MatchingRunOut], summary="매칭 진행 상태와 결과 (로딩 화면에서 주기적으로 조회)")
def get_matching_run(run_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_run(db, user, run_id))


@router.post("/matching-runs/{run_id}/confirm", response_model=ApiResponse[list[TeamOut]], summary="매칭 결과 확정 (관리자)")
def confirm_matching_run(run_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.confirm_run(db, user, run_id))


@router.post("/projects/{project_id}/reopen", response_model=ApiResponse[MatchingRunOut | None], summary="매칭 확정 취소·재편성 (관리자)")
def reopen_project(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.reopen_project(db, user, project_id))
