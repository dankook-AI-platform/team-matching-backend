"""회의 시간 추천: 팀원 전원이 비는 연속 구간 중 최소 길이 이상인 것."""

from app.matching.common.timegrid import ALL_DAYS, SLOT_MINUTES, SLOTS_PER_DAY, slot_label, to_hhmm, to_minutes


def _windows(common: frozenset[int]) -> list[list[int]]:
    """연속 슬롯끼리 묶는다. 요일이 바뀌면 끊는다."""
    windows: list[list[int]] = []
    for slot in sorted(common):
        if windows and slot == windows[-1][-1] + 1 and slot % SLOTS_PER_DAY != 0:
            windows[-1].append(slot)
        else:
            windows.append([slot])
    return windows


def common_windows(common: frozenset[int]) -> list[dict]:
    """전원 공통 시간 전부 (길이 제한 없이, 요일·시간순)."""
    return sorted(recommend_meeting_slots(common, SLOT_MINUTES, limit=None), key=lambda w: (ALL_DAYS.index(w["day"]), w["start"]))


def recommend_meeting_slots(common: frozenset[int], min_minutes: int = 60, limit: int | None = 5) -> list[dict]:
    min_slots = -(-min_minutes // SLOT_MINUTES)  # 올림
    candidates = [w for w in _windows(common) if len(w) >= min_slots]
    candidates.sort(key=lambda w: (-len(w), w[0]))  # 긴 구간 먼저, 같으면 이른 시간

    result = []
    for window in candidates[:limit]:
        day, begin = slot_label(window[0])
        minutes = len(window) * SLOT_MINUTES
        result.append({"day": day, "start": begin, "end": to_hhmm(to_minutes(begin) + minutes), "minutes": minutes})
    return result
