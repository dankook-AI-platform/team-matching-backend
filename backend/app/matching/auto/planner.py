"""자동형 매칭: 수강생 전체를 유사도로 먼저 묶은 뒤(초기 그룹) 최적화한다."""

from app.matching.common.optimizer import TeamPlan, optimize_teams, team_sizes
from app.matching.common.similarity import jaccard


def similarity_groups(free_by_user: dict[str, frozenset[int]], sizes: list[int]) -> list[list[str]]:
    """남은 학생 중 맨 앞 학생을 기준으로, 그룹과 평균 유사도가 가장 높은 학생을 차례로 붙인다."""
    remaining = sorted(free_by_user)
    groups = []
    for size in sizes:
        group = [remaining.pop(0)]
        while len(group) < size:
            best = max(
                remaining,
                key=lambda u: sum(jaccard(free_by_user[u], free_by_user[g]) for g in group) / len(group),
            )
            remaining.remove(best)
            group.append(best)
        groups.append(group)
    return groups


def plan_auto_teams(
    free_by_user: dict[str, frozenset[int]],
    team_size: int,
    seed: int,
    time_limit_seconds: float,
    roles_by_user: dict[str, str] | None = None,
) -> list[TeamPlan]:
    sizes = team_sizes(len(free_by_user), team_size)
    initial = similarity_groups(free_by_user, sizes)
    return optimize_teams(free_by_user, sizes, initial, seed, time_limit_seconds, roles_by_user)
