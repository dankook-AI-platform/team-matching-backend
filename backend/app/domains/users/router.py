from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.users import service
from app.domains.users.schemas import BusyIntervalOut, BusyIntervalsIn, NotificationOut, ProfessorCodeIn, UserOut
from app.models import User

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=ApiResponse[UserOut], summary="내 정보")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_me(db, user))


@router.get("/me/busy-intervals", response_model=ApiResponse[list[BusyIntervalOut]], summary="개인 일정 조회")
def get_busy_intervals(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_busy_intervals(db, user))


@router.put("/me/busy-intervals", response_model=ApiResponse[list[BusyIntervalOut]], summary="개인 일정 전체 교체 (아르바이트·통학 등)")
def replace_busy_intervals(body: BusyIntervalsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.replace_busy_intervals(db, user, body))


@router.post("/me/professor", response_model=ApiResponse[UserOut], summary="교수자 인증 코드로 교수자(관리자) 되기")
def become_professor(body: ProfessorCodeIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.become_professor(db, user, body.code))


@router.get("/me/notifications", response_model=ApiResponse[list[NotificationOut]], summary="내 알림 (팀 배정·새 팀플·확정 대기 매칭)")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_notifications(db, user))


@router.post("/me/notifications/read", response_model=ApiResponse[bool], summary="알림을 모두 읽음으로")
def mark_notifications_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    service.mark_notifications_read(db, user)
    return ok(True)
