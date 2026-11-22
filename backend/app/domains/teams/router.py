from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.teams import service
from app.domains.teams.schemas import MeetingSlot, TeamOut
from app.models import User

router = APIRouter(tags=["teams"])


@router.get("/projects/{project_id}/teams", response_model=ApiResponse[list[TeamOut]], summary="확정된 팀 목록 (관리자: 전체, 학생: 내 팀)")
def list_project_teams(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_project_teams(db, user, project_id))


@router.get("/teams/{team_id}", response_model=ApiResponse[TeamOut], summary="팀 상세 (팀원·공통 시간·추천 회의 시간)")
def get_team(team_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_team(db, user, team_id))


@router.get("/teams/{team_id}/meeting-slots", response_model=ApiResponse[list[MeetingSlot]], summary="팀 회의 가능 시간")
def get_meeting_slots(team_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.get_team(db, user, team_id).meeting_slots)
