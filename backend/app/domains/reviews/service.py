"""팀원 기여도 평가.

- 같은 확정 팀의 팀원만, 자기 자신을 뺀 팀원을 평가한다 (진행 중·완료 후 언제든 고칠 수 있다).
- 학생은 자기가 준 평가만 본다. 받은 평가도, 다른 팀원끼리의 평가도 볼 수 없다.
- 팀원별 전체 기여도(평균·개수·코멘트)는 그 팀플을 연 담당 교수만 본다.
"""

from statistics import mean

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import bad_request, forbidden, not_found
from app.domains.projects.service import get_project_or_404, require_owner
from app.domains.reviews.schemas import MemberContribution, MyReviewOut, ReceivedReview, ReviewIn, TeamContribution
from app.domains.users import repository as user_repo
from app.models import PeerReview, Team, TeamMember, User


def _member_ids(db: Session, team_id: int) -> list[str]:
    return sorted(db.scalars(select(TeamMember.user_id).where(TeamMember.team_id == team_id)))


def _my_team(db: Session, user: User, team_id: int) -> tuple[Team, list[str]]:
    team = db.get(Team, team_id)
    if team is None:
        raise not_found("팀")
    members = _member_ids(db, team.id)
    if user.id not in members:
        raise forbidden("팀원만 평가할 수 있습니다.")
    return team, members


def list_my_reviews(db: Session, user: User, team_id: int) -> list[MyReviewOut]:
    _my_team(db, user, team_id)
    query = select(PeerReview).where(PeerReview.team_id == team_id, PeerReview.reviewer_id == user.id)
    return [MyReviewOut(reviewee_id=r.reviewee_id, score=r.score, comment=r.comment) for r in db.scalars(query)]


def save_review(db: Session, user: User, team_id: int, reviewee_id: str, body: ReviewIn) -> MyReviewOut:
    team, members = _my_team(db, user, team_id)
    if reviewee_id == user.id:
        raise bad_request("SELF_REVIEW", "자기 자신은 평가할 수 없습니다.")
    if reviewee_id not in members:
        raise bad_request("NOT_TEAMMATE", "같은 팀원만 평가할 수 있습니다.")
    comment = (body.comment or "").strip() or None
    review = db.get(PeerReview, (team.id, user.id, reviewee_id))
    if review is None:
        db.add(PeerReview(team_id=team.id, reviewer_id=user.id, reviewee_id=reviewee_id, score=body.score, comment=comment))
    else:
        review.score, review.comment = body.score, comment
    db.commit()
    return MyReviewOut(reviewee_id=reviewee_id, score=body.score, comment=comment)


def project_contributions(db: Session, user: User, project_id: int) -> list[TeamContribution]:
    """담당 교수 전용: 확정된 팀마다 팀원별로 받은 평가를 모은다."""
    project = get_project_or_404(db, project_id)
    require_owner(project, user)
    result = []
    for team in db.scalars(select(Team).where(Team.project_id == project.id).order_by(Team.number)):
        members = _member_ids(db, team.id)
        users = user_repo.get_users(db, members)
        received: dict[str, list[PeerReview]] = {m: [] for m in members}
        for review in db.scalars(select(PeerReview).where(PeerReview.team_id == team.id)):
            received.setdefault(review.reviewee_id, []).append(review)
        result.append(TeamContribution(
            team_id=team.id,
            number=team.number,
            members=[
                MemberContribution(
                    user_id=m,
                    display_name=users[m].display_name,
                    average=round(mean(r.score for r in received[m]), 2) if received[m] else None,
                    review_count=len(received[m]),
                    expected_count=len(members) - 1,
                    reviews=[ReceivedReview(reviewer_name=users[r.reviewer_id].display_name, score=r.score, comment=r.comment) for r in received[m]],
                )
                for m in members
            ],
        ))
    return result
