"""일주일을 30분 칸으로 나눈 격자. 슬롯 번호 = 요일 순서 * 하루 칸 수 + 그날 칸 순서."""

DAYS = ["MON", "TUE", "WED", "THU", "FRI"]  # 매칭·회의 추천 대상 요일
ALL_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]  # 저장 가능한 요일
SLOT_MINUTES = 30
DAY_START_MINUTES = 9 * 60
DAY_END_MINUTES = 21 * 60
SLOTS_PER_DAY = (DAY_END_MINUTES - DAY_START_MINUTES) // SLOT_MINUTES
ALL_SLOTS = frozenset(range(len(DAYS) * SLOTS_PER_DAY))


def to_minutes(hhmm: str) -> int:
    hours, minutes = hhmm.split(":")
    return int(hours) * 60 + int(minutes)


def to_hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def slots_of(day: str, start: str, end: str) -> set[int]:
    """[start, end)와 조금이라도 겹치는 슬롯. 격자 밖(주말, 9시 전, 21시 후)은 무시."""
    if day not in DAYS:
        return set()
    base = DAYS.index(day) * SLOTS_PER_DAY
    begin = max(to_minutes(start), DAY_START_MINUTES) - DAY_START_MINUTES
    finish = min(to_minutes(end), DAY_END_MINUTES) - DAY_START_MINUTES
    if finish <= begin:
        return set()
    first = begin // SLOT_MINUTES
    last = (finish - 1) // SLOT_MINUTES
    return {base + i for i in range(first, last + 1)}


def slot_label(slot: int) -> tuple[str, str]:
    """슬롯 번호 → (요일, 시작 HH:MM)"""
    day = DAYS[slot // SLOTS_PER_DAY]
    return day, to_hhmm(DAY_START_MINUTES + (slot % SLOTS_PER_DAY) * SLOT_MINUTES)
