"""가용 시간: 수업과 개인 일정을 뺀 빈 슬롯 집합."""

from collections.abc import Iterable

from app.matching.common.timegrid import ALL_SLOTS, slots_of


def free_slots(busy: Iterable[tuple[str, str, str]]) -> frozenset[int]:
    """busy: (요일, 시작, 끝) 목록. 시간표·개인 일정을 모두 넣는다."""
    taken: set[int] = set()
    for day, start, end in busy:
        taken |= slots_of(day, start, end)
    return ALL_SLOTS - taken


def common_free(free_sets: Iterable[frozenset[int]]) -> frozenset[int]:
    result = ALL_SLOTS
    for free in free_sets:
        result &= free
    return result
