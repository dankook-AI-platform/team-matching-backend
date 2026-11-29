"""픽셀 블록 검출 + AI 글자 정렬. 에브리타임과 같은 구조의 시간표를 그려서 확인한다 (AI 호출 없음)."""

import io

from PIL import Image, ImageDraw

from app.ai.timetable_recognizer import HourLabel, RecognizedBlock, RecognizedTimetable
from app.domains.timetables.block_aligner import align
from app.domains.timetables.block_detector import detect

W, H = 600, 800
LEFT, TOP, COL, HOUR = 50, 100, 100, 60  # 첫 열 x, 9시 선 y, 열 너비, 1시간 높이
DAYS = ["MON", "TUE", "WED", "THU", "FRI"]


def _y(hhmm: str) -> int:
    h, m = map(int, hhmm.split(":"))
    return TOP + (h - 9) * HOUR + m * HOUR // 60


def _draw(blocks, dark=False) -> bytes:
    bg, line = ((20, 20, 20), (70, 70, 70)) if dark else ((255, 255, 255), (225, 225, 225))
    im = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(im)
    for k in range(11):  # 9시 ~ 19시 가로선
        d.line((0, TOP + k * HOUR, W, TOP + k * HOUR), fill=line)
    for c in range(6):
        d.line((LEFT + c * COL, TOP - 30, LEFT + c * COL, H), fill=line)
    for day, start, end, color in blocks:
        x = LEFT + DAYS.index(day) * COL
        d.rectangle((x + 1, _y(start) + 1, x + COL - 1, _y(end) - 1), fill=color)
        d.rectangle((x + 6, _y(start) + 6, x + 60, _y(start) + 16), fill=(255, 255, 255))  # 흰 글자 자리
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


BLOCKS = [
    ("MON", "10:30", "11:45", (240, 130, 115)),
    ("MON", "13:00", "15:00", (200, 170, 90)),
    ("MON", "15:00", "16:00", (200, 170, 90)),  # 같은 색이 격자선만 두고 붙어 있음
    ("WED", "10:30", "11:45", (240, 130, 115)),
    ("THU", "09:00", "12:00", (110, 200, 120)),
    ("FRI", "09:00", "12:00", (110, 160, 220)),  # 목요일 칸과 틈 없이 붙은 다른 색
]


def _recognized(start_error_minutes: int = 0, blocks=BLOCKS, height: int = H) -> RecognizedTimetable:
    """AI가 준 것처럼: 박스는 대략, 시작·끝 시각은 틀릴 수 있음, 시간 눈금 숫자는 12시간제."""
    items = []
    for i, (day, start, end, _) in enumerate(blocks):
        x = LEFT + DAYS.index(day) * COL
        bottom = min(_y(end), height)
        box = [int((_y(start) + 4) / height * 1000), int((x + 5) / W * 1000), int((bottom - 3) / height * 1000), int((x + COL - 4) / W * 1000)]
        h, m = map(int, start.split(":"))
        wrong = f"{h:02d}:{(m + start_error_minutes) % 60:02d}"
        items.append(RecognizedBlock(name=f"과목{i}", day=day.title(), start=wrong, end="23:00", room="301", box_2d=box, uncertain=False))
    labels = [
        HourLabel(text=str((9 + k - 1) % 12 + 1), y=int((TOP + k * HOUR + 15) / height * 1000))
        for k in range(10)
        if TOP + k * HOUR + 15 < height
    ]
    return RecognizedTimetable(semester=None, blocks=items, hour_labels=labels)


def _times(entries):
    return sorted((e["day"], e["start"], e["end"]) for e in entries)


EXPECTED = sorted((day, start, end) for day, start, end, _ in BLOCKS)


def test_blocks_and_hour_grid_are_found_in_light_and_dark():
    for dark in (False, True):
        detection = detect(_draw(BLOCKS, dark))
        assert len(detection.blocks) == len(BLOCKS), dark
        assert abs(detection.hour_grid.spacing - HOUR) < 1
        assert abs(detection.hour_grid.first_line - TOP) < 2


def test_times_come_from_pixels_not_from_ai_guesses():
    image = _draw(BLOCKS)
    entries = align(detect(image), _recognized(start_error_minutes=30))  # AI 시작 시각이 전부 30분 틀려도
    assert _times(entries) == EXPECTED
    names = {(day, start): f"과목{i}" for i, (day, start, _, _) in enumerate(BLOCKS)}
    assert all(e["course_name"] == names[(e["day"], e["start"])] for e in entries)


def test_falls_back_to_block_starts_when_no_hour_labels():
    recognized = _recognized()
    recognized.hour_labels = []
    assert _times(align(detect(_draw(BLOCKS)), recognized)) == EXPECTED


def test_block_cut_at_bottom_of_capture_needs_review():
    blocks = BLOCKS + [("TUE", "17:00", "19:00", (150, 120, 220))]
    height = _y("18:00")
    im = Image.open(io.BytesIO(_draw(blocks))).crop((0, 0, W, height))  # 18시에서 잘린 캡처
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    entries = align(detect(buf.getvalue()), _recognized(blocks=blocks, height=height))
    cut = next(e for e in entries if e["course_name"] == f"과목{len(BLOCKS)}")
    assert cut["start"] == "17:00" and cut["needs_review"]


def test_no_blocks_means_fallback():
    blank = io.BytesIO()
    Image.new("RGB", (100, 100), (255, 255, 255)).save(blank, format="PNG")
    assert align(detect(blank.getvalue()), _recognized()) is None


def test_pixel_result_is_dropped_when_it_disagrees_with_ai():
    """다크 모드 캡처 등에서 픽셀 검출이 블록을 잘게 쪼개면, 보정하지 않고 AI 값을 쓴다."""
    from app.domains.timetables.block_detector import Block, Detection, HourGrid
    from app.domains.timetables.service import _detection_agrees

    recognized = _recognized()
    shredded = Detection(
        [Block(0, y, 10, y + 5, 0, False) for y in range(0, 400, 10)], (400, H), HourGrid(10, 50, 3)
    )
    assert not _detection_agrees(shredded, recognized)
    assert _detection_agrees(detect(_draw(BLOCKS)), recognized)
