"""최종 배정 (CP-SAT). 팀 인원을 지키면서 공통 시간이 가장 적은 팀의 공통 시간을 최대로 만든다.

모집형·자동형이 함께 쓴다. 두 방식의 차이는 초기 그룹(hint)뿐이다.
"""

from dataclasses import dataclass

from ortools.sat.python import cp_model

from app.matching.common.availability import common_free
from app.matching.common.timegrid import ALL_SLOTS


@dataclass
class TeamPlan:
    member_ids: list[str]
    common_slots: frozenset[int]


def team_sizes(count: int, team_size: int) -> list[int]:
    """team_size를 넘지 않게 팀 수를 정하고, 인원 차이는 최대 1명."""
    teams = -(-count // team_size)
    base, extra = divmod(count, teams)
    return [base + 1 if t < extra else base for t in range(teams)]


def chunk_groups(user_ids: list[str], sizes: list[int]) -> list[list[str]]:
    groups, i = [], 0
    for size in sizes:
        groups.append(user_ids[i : i + size])
        i += size
    return groups


def optimize_teams(
    free_by_user: dict[str, frozenset[int]],
    sizes: list[int],
    initial_groups: list[list[str]] | None,
    seed: int,
    time_limit_seconds: float,
) -> list[TeamPlan]:
    users = sorted(free_by_user)
    slots = sorted(ALL_SLOTS)
    teams = range(len(sizes))

    model = cp_model.CpModel()
    x = {(s, t): model.NewBoolVar(f"x_{s}_{t}") for s in range(len(users)) for t in teams}
    for s in range(len(users)):
        model.AddExactlyOne(x[s, t] for t in teams)
    for t in teams:
        model.Add(sum(x[s, t] for s in range(len(users))) == sizes[t])

    common_count = []
    for t in teams:
        c = {j: model.NewBoolVar(f"c_{t}_{j}") for j in slots}
        for j in slots:
            for s, user in enumerate(users):
                if j not in free_by_user[user]:
                    model.AddImplication(x[s, t], c[j].Not())  # 그 시간에 바쁜 학생이 팀에 있으면 공통 시간 아님
        total = model.NewIntVar(0, len(slots), f"common_{t}")
        model.Add(total == sum(c.values()))
        common_count.append(total)

    worst = model.NewIntVar(0, len(slots), "worst")
    for total in common_count:
        model.Add(worst <= total)
    model.Maximize(worst * (len(slots) * len(sizes) + 1) + sum(common_count))  # 1순위: 가장 불리한 팀, 2순위: 전체 합

    if initial_groups:
        index = {u: i for i, u in enumerate(users)}
        for t, group in enumerate(initial_groups):
            for user in group:
                for tt in teams:
                    model.AddHint(x[index[user], tt], tt == t)

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = time_limit_seconds
    solver.parameters.num_workers = 1  # 같은 입력이면 같은 결과
    solver.parameters.random_seed = seed
    status = solver.Solve(model)

    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        groups = [[u for s, u in enumerate(users) if solver.Value(x[s, t])] for t in teams]
    else:
        groups = initial_groups or chunk_groups(users, sizes)  # 시간 안에 못 풀면 간단한 방식으로 대체

    return [TeamPlan(g, common_free(free_by_user[u] for u in g)) for g in groups]
