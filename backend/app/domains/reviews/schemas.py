from typing import Annotated

from pydantic import BaseModel, Field


class ReviewIn(BaseModel):
    score: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[str | None, Field(max_length=500)] = None


class MyReviewOut(ReviewIn):
    """내가 준 평가 (받은 평가는 학생에게 돌려주지 않는다)."""

    reviewee_id: str


class ReceivedReview(BaseModel):
    reviewer_name: str
    score: int
    comment: str | None


class MemberContribution(BaseModel):
    user_id: str
    display_name: str
    average: float | None  # 받은 평가가 없으면 None
    review_count: int  # 받은 평가 수
    expected_count: int  # 받을 수 있는 최대 평가 수 (팀원 수 - 1)
    reviews: list[ReceivedReview]


class TeamContribution(BaseModel):
    team_id: int
    number: int
    members: list[MemberContribution]
