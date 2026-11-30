from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.response import ApiResponse, ok
from app.domains.reviews import service
from app.domains.reviews.schemas import MyReviewOut, ReviewIn, TeamContribution
from app.models import User

router = APIRouter(tags=["reviews"])


@router.get("/teams/{team_id}/reviews/mine", response_model=ApiResponse[list[MyReviewOut]], summary="내가 준 팀원 평가 (팀원)")
def list_my_reviews(team_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.list_my_reviews(db, user, team_id))


@router.put("/teams/{team_id}/reviews/{reviewee_id}", response_model=ApiResponse[MyReviewOut], summary="팀원 기여도 평가 저장 (나를 뺀 팀원)")
def save_review(team_id: int, reviewee_id: str, body: ReviewIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.save_review(db, user, team_id, reviewee_id, body))


@router.get("/projects/{project_id}/contributions", response_model=ApiResponse[list[TeamContribution]], summary="팀원별 기여도 (담당 교수만)")
def project_contributions(project_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ok(service.project_contributions(db, user, project_id))
