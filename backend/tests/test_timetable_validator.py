from app.ai.timetable_recognizer import RecognizedBlock, RecognizedTimetable, normalize_day
from app.domains.timetables.validator import mark_overlaps, to_draft_entries


def _block(**kw) -> RecognizedBlock:
    base = {"name": "자료구조", "day": "MON", "start": "09:00", "end": "10:30", "room": "공학관 301호", "box_2d": None, "uncertain": False}
    return RecognizedBlock(**{**base, **kw})


def test_day_names_are_normalized():
    assert [normalize_day(d) for d in ("Mon", "monday", "월", "THU", "x", None)] == ["MON", "MON", "MON", "THU", None, None]
    assert _block(day="Wed").day == "WED"


def test_missing_or_broken_values_need_review_and_are_not_invented():
    entries = to_draft_entries(
        RecognizedTimetable(
            semester=None,
            blocks=[_block(room=None), _block(name="운영체제", day="TUE", start="9시"), _block(name="알고리즘", day="XXX")],
        )
    )
    assert entries[0]["needs_review"] and entries[0]["room"] is None
    assert entries[1]["needs_review"] and entries[1]["start"] is None
    assert entries[2]["needs_review"] and entries[2]["day"] is None


def test_overlapping_courses_need_review():
    entries = to_draft_entries(RecognizedTimetable(semester=None, blocks=[_block(), _block(name="알고리즘", start="10:00", end="11:00")]))
    mark_overlaps(entries)
    assert all(e["needs_review"] for e in entries)
