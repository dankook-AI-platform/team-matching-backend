"""모집형 매칭: 참여 신청한 학생끼리, 공강 기준으로 바로 최적화한다."""

from app.matching.common.optimizer import TeamPlan, optimize_teams, team_sizes


def plan_recruit_teams(
    free_by_user: dict[str, frozenset[int]],
    team_size: int,
    seed: int,
    time_limit_seconds: float,
    roles_by_user: dict[str, str] | None = None,
) -> list[TeamPlan]:
    sizes = team_sizes(len(free_by_user), team_size)
    return optimize_teams(free_by_user, sizes, None, seed, time_limit_seconds, roles_by_user)
