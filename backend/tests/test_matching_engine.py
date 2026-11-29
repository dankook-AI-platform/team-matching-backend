from app.matching import PLANNERS
from app.matching.auto.planner import similarity_groups
from app.matching.common.availability import common_free, free_slots
from app.matching.common.meeting_slots import recommend_meeting_slots
from app.matching.common.optimizer import team_sizes
from app.matching.common.timegrid import ALL_SLOTS, SLOTS_PER_DAY, slots_of


def test_slots_cover_partial_overlap():
    # 09:00-10:15 → 09:00, 09:30, 10:00 세 칸
    assert slots_of("MON", "09:00", "10:15") == {0, 1, 2}
    assert slots_of("TUE", "09:00", "09:30") == {SLOTS_PER_DAY}
    assert slots_of("SAT", "09:00", "12:00") == set()


def test_team_sizes_never_exceed_and_balance():
    assert team_sizes(30, 5) == [5] * 6
    assert team_sizes(7, 5) == [4, 3]
    assert team_sizes(11, 4) == [4, 4, 3]


def test_meeting_slots_need_min_length_and_split_by_day():
    common = frozenset(slots_of("MON", "15:00", "16:30") | slots_of("TUE", "09:00", "09:30") | {SLOTS_PER_DAY - 1, SLOTS_PER_DAY})
    slots = recommend_meeting_slots(common, 60)
    assert slots == [{"day": "MON", "start": "15:00", "end": "16:30", "minutes": 90}]


def _two_groups(n: int) -> dict[str, frozenset[int]]:
    """짝수 번 학생은 오전 수업, 홀수 번 학생은 오후 수업."""
    morning = [(d, "09:00", "13:00") for d in ("MON", "TUE", "WED", "THU", "FRI")]
    afternoon = [(d, "13:00", "21:00") for d in ("MON", "TUE", "WED", "THU", "FRI")]
    return {f"s{i:02d}": free_slots(morning if i % 2 == 0 else afternoon) for i in range(n)}


def _worst_common(plans) -> int:
    return min(len(p.common_slots) for p in plans)


def test_both_planners_group_compatible_students():
    free = _two_groups(12)
    naive_worst = len(common_free([free["s00"], free["s01"]]))  # 섞이면 공통 시간 0
    for kind, planner in PLANNERS.items():
        plans = planner(free, 3, seed=42, time_limit_seconds=5)
        assert sorted(u for p in plans for u in p.member_ids) == sorted(free), kind
        assert all(len(p.member_ids) == 3 for p in plans), kind
        assert _worst_common(plans) > naive_worst, kind


def test_planner_is_deterministic():
    free = _two_groups(10)
    first = PLANNERS["auto"](free, 5, seed=7, time_limit_seconds=5)
    second = PLANNERS["auto"](free, 5, seed=7, time_limit_seconds=5)
    assert [p.member_ids for p in first] == [p.member_ids for p in second]


def test_similarity_groups_put_similar_students_together():
    groups = similarity_groups(_two_groups(6), [3, 3])
    for group in groups:
        assert len({int(u[1:]) % 2 for u in group}) == 1


def test_student_without_timetable_is_free_everywhere():
    assert free_slots([]) == ALL_SLOTS


def test_roles_are_spread_when_free_time_ties():
    """공강이 모두 같으면 역할이 겹치지 않게 나눈다."""
    same = free_slots([("MON", "09:00", "12:00")])
    free = {u: same for u in ("a", "b", "c", "d")}
    roles = {"a": "개발", "b": "개발", "c": "디자인", "d": "디자인"}
    for kind, planner in PLANNERS.items():
        plans = planner(free, 2, seed=42, time_limit_seconds=5, roles_by_user=roles)
        assert all({roles[u] for u in p.member_ids} == {"개발", "디자인"} for p in plans), kind


def test_free_time_beats_roles():
    """역할보다 공강이 먼저: 오전반·오후반을 섞어 역할을 맞추지 않는다."""
    free = _two_groups(4)  # s00·s02 오전 수업, s01·s03 오후 수업
    roles = {"s00": "개발", "s02": "개발", "s01": "디자인", "s03": "디자인"}
    plans = PLANNERS["recruit"](free, 2, seed=42, time_limit_seconds=5, roles_by_user=roles)
    assert sorted(sorted(p.member_ids) for p in plans) == [["s00", "s02"], ["s01", "s03"]]
