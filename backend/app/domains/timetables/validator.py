"""AI 인식 결과 검증: 형식 검사, 겹침·누락 표시.

블록 정렬(block_aligner)에 실패했을 때 AI 값만으로 초안을 만들 때 쓴다.
통과 못 한 값은 지우지 않고 needs_review=True로 표시해 학생이 고치게 한다.
"""

import re

from app.ai.timetable_recognizer import RecognizedTimetable
from app.matching.common.timegrid import ALL_DAYS, to_minutes

_TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _valid_time(value: str | None) -> bool:
    return bool(value and _TIME.match(value))


def to_draft_entries(recognized: RecognizedTimetable) -> list[dict]:
    entries = []
    for block in recognized.blocks:
        day = block.day if block.day in ALL_DAYS else None
        times_ok = _valid_time(block.start) and _valid_time(block.end) and to_minutes(block.start) < to_minutes(block.end)
        entries.append(
            {
                "course_name": block.name,
                "day": day,
                "start": block.start if _valid_time(block.start) else None,
                "end": block.end if _valid_time(block.end) else None,
                "room": block.room,
                "needs_review": block.uncertain or not block.name or day is None or not times_ok or not block.room,
            }
        )
    mark_overlaps(entries)
    return entries


def mark_overlaps(entries: list[dict]) -> None:
    timed = [e for e in entries if e["day"] and e["start"] and e["end"]]
    for i, a in enumerate(timed):
        for b in timed[i + 1 :]:
            if a["day"] == b["day"] and to_minutes(a["start"]) < to_minutes(b["end"]) and to_minutes(b["start"]) < to_minutes(a["end"]):
                a["needs_review"] = b["needs_review"] = True
