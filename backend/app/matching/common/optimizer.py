"""최종 배정 (CP-SAT). 팀 인원을 지키면서 공통 시간이 가장 적은 팀의 공통 시간을 최대로 만든다.

우선순위: 1) 가장 불리한 팀의 공통 시간 2) 팀마다 갖춘 역할 수(역할을 고른 경우) 3) 전체 공통 시간 합
역할이 있으면 두 단계로 푼다: 공강으로 먼저 풀고, 그 공강을 지킨 채 역할을 맞춘다.

모집형·자동형이 함께 쓴다. 두 방식의 차이는 초기 그룹(hint)뿐이다.
"""

from dataclasses import dataclass

from app.matching.common.availability import common_free
from app.matching.common.timegrid import ALL_SLOTS

ROLE_PHASE_RATIO = 0.3  # 역할 맞추기 단계에 추가로 쓰는 시간 (공강 단계 대비)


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
    roles_by_user: dict[str, str] | None = None,
) -> list[TeamPlan]:
    users = sorted(free_by_user)
    slots = sorted(ALL_SLOTS)
    teams = range(len(sizes))

    from ortools.sat.python import cp_model  # 무거운 라이브러리라 매칭할 때만 불러온다 (서버 시작 시간 단축)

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

    # 역할: 팀마다 그 역할을 고른 학생이 한 명이라도 있으면 '갖춤'
    roles_by_user = roles_by_user or {}
    covered = []
    for role in sorted(set(roles_by_user.values())):
        holders = [s for s, u in enumerate(users) if roles_by_user.get(u) == role]
        for t in teams:
            has = model.NewBoolVar(f"role_{role}_{t}")
            model.Add(has <= sum(x[s, t] for s in holders))
            covered.append(has)

    # 1단계: 공강만 본다 (가장 불리한 팀 우선, 다음은 전체 합)
    model.Maximize(worst * (len(slots) * len(sizes) + 1) + sum(common_count))
    if initial_groups:
        index = {u: i for i, u in enumerate(users)}
        for t, group in enumerate(initial_groups):
            for user in group:
                for tt in teams:
                    model.AddHint(x[index[user], tt], tt == t)

    # 역할과 한 번에 섞어 풀거나 시간을 나누면 공강 품질이 떨어졌다 (30명 기준 가장 불리한 팀 1~2시간)
    groups = _solve(model, x, users, teams, seed, time_limit_seconds)

    # 2단계: 1단계의 '가장 불리한 팀' 공강을 지킨 채로 역할을 최대한 갖춘다
    if covered and groups:
        model.Add(worst >= min(len(common_free(free_by_user[u] for u in g)) for g in groups))
        model.ClearHints()
        for t, group in enumerate(groups):
            for s, user in enumerate(users):
                model.AddHint(x[s, t], user in group)
        model.Maximize(sum(covered) * (len(slots) * len(sizes) + 1) + sum(common_count))
        groups = _solve(model, x, users, teams, seed, time_limit_seconds * ROLE_PHASE_RATIO) or groups

    groups = groups or initial_groups or chunk_groups(users, sizes)  # 시간 안에 못 풀면 간단한 방식으로 대체
    return [TeamPlan(g, common_free(free_by_user[u] for u in g)) for g in groups]


def _solve(model, x, users, teams, seed: int, seconds: float) -> list[list[str]] | None:
    from ortools.sat.python import cp_model

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = seconds
    solver.parameters.num_workers = 1  # 같은 입력이면 같은 결과
    solver.parameters.random_seed = seed
    if solver.Solve(model) not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None
    return [[u for s, u in enumerate(users) if solver.Value(x[s, t])] for t in teams]
