"""AI가 읽은 글자와 픽셀로 찾은 블록·눈금선을 합쳐 정확한 시간표 초안을 만든다.

- 짝짓기: AI가 준 대략의 박스와 실제 블록이 가장 많이 겹치는 것끼리
- 요일: 같은 칸(band)의 블록들이 AI 요일로 투표, 투표가 없는 칸은 칸 간격으로 추정
- 시간: 픽셀로 찾은 1시간 눈금선 간격으로 '픽셀 → 분'을 정하고, 첫 눈금선이 몇 시인지는
        AI가 읽은 눈금 숫자(없으면 블록 시작 시각 투표)로 정한다. AI 시간 값 자체는 쓰지 않는다.
실패하면 None을 돌려주고, 호출하는 쪽이 AI 값만 쓰는 방식으로 돌아간다.
"""

from collections import Counter
from statistics import median

from app.ai.timetable_recognizer import RecognizedBlock, RecognizedTimetable
from app.domains.timetables.block_detector import Block, Detection, HourGrid
from app.matching.common.timegrid import ALL_DAYS, to_hhmm, to_minutes

MIN_IOU = 0.2
SNAP_MINUTES = 5
EDGE_NEAR_LINE = 0.15  # 블록 끝이 눈금선에서 간격의 이 비율 안이면 '선에 맞춘 블록'
LABEL_OFFSET = 0.25  # 눈금 숫자는 선보다 이만큼(간격 대비) 아래에 적힌다


def align(detection: Detection, recognized: RecognizedTimetable) -> list[dict] | None:
    blocks, grid = detection.blocks, detection.hour_grid
    if not blocks or grid is None:
        return None
    pairs = _match(blocks, detection.size, recognized.blocks)
    if not pairs:
        return None

    first_hour = _first_hour_from_labels(grid, detection.size[1], recognized) or _first_hour_from_blocks(grid, blocks, pairs)
    if first_hour is None:
        return None
    to_min = lambda y: first_hour * 60 + (y - grid.first_line) / grid.spacing * 60  # noqa: E731
    top_offset, bottom_offset = _edge_offsets(grid, blocks)
    days = _band_days(blocks, pairs)

    entries = []
    for i, block in enumerate(blocks):
        ai = pairs.get(i)
        start = _snap(to_min(block.y0 - top_offset))
        end = _snap(to_min(block.y1 + 1 + bottom_offset))
        if not (0 <= start < end <= 24 * 60):
            return None
        day = days.get(block.band)
        entries.append(
            {
                "course_name": ai.name if ai else None,
                "day": day,
                "start": to_hhmm(start),
                "end": to_hhmm(end),
                "room": ai.room if ai else None,
                # AI 시간 값은 자주 틀리므로 비교하지 않는다 (시간은 픽셀 계산이 기준)
                "needs_review": ai is None or ai.uncertain or block.touches_bottom
                or not ai.name or not ai.room or day is None,
            }
        )

    # 블록과 짝이 안 된 AI 항목(시간 없는 온라인 강의, 못 찾은 블록)은 확인 필요로 덧붙인다
    matched = {id(ai) for ai in pairs.values()}
    for ai in recognized.blocks:
        if id(ai) not in matched and ai.name:
            entries.append(
                {
                    "course_name": ai.name,
                    "day": ai.day,
                    "start": ai.start if _valid_hhmm(ai.start) else None,
                    "end": ai.end if _valid_hhmm(ai.end) else None,
                    "room": ai.room,
                    "needs_review": True,
                }
            )
    return entries


def _snap(minutes: float) -> int:
    return int(round(minutes / SNAP_MINUTES) * SNAP_MINUTES)


def _valid_hhmm(value: str | None) -> bool:
    try:
        return value is not None and 0 <= to_minutes(value) <= 24 * 60
    except ValueError:
        return False


def _iou(a: tuple[float, ...], b: tuple[float, ...]) -> float:
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def _match(blocks: list[Block], size: tuple[int, int], items: list[RecognizedBlock]) -> dict[int, RecognizedBlock]:
    """블록 번호 → AI 항목. 겹침이 큰 쌍부터 한 번씩만 짝짓는다."""
    width, height = size
    candidates = []
    for j, ai in enumerate(items):
        if not ai.box_2d or len(ai.box_2d) != 4:
            continue
        ymin, xmin, ymax, xmax = ai.box_2d
        ai_box = (xmin * width / 1000, ymin * height / 1000, xmax * width / 1000, ymax * height / 1000)
        for i, b in enumerate(blocks):
            score = _iou(ai_box, (b.x0, b.y0, b.x1 + 1, b.y1 + 1))
            if score >= MIN_IOU:
                candidates.append((score, i, j))

    pairs: dict[int, RecognizedBlock] = {}
    used: set[int] = set()
    for _, i, j in sorted(candidates, reverse=True):
        if i not in pairs and j not in used:
            pairs[i] = items[j]
            used.add(j)
    return pairs


def _first_hour_from_labels(grid: HourGrid, height: int, recognized: RecognizedTimetable) -> int | None:
    """눈금 숫자 → 첫 눈금선의 시각. 12시간제(…11, 12, 1, 2…)는 위에서부터 커지도록 12를 더한다."""
    labels = []
    for label in sorted(recognized.hour_labels, key=lambda h: h.y):
        digits = "".join(ch for ch in label.text if ch.isdigit())
        if digits:
            labels.append((label.y * height / 1000, int(digits)))
    votes: Counter = Counter()
    previous = None
    for y, hour in labels:
        while previous is not None and hour <= previous:
            hour += 12
        previous = hour
        line_index = round((y - grid.first_line) / grid.spacing - LABEL_OFFSET)
        votes[hour - line_index] += 1
    if not votes:
        return None
    first, count = votes.most_common(1)[0]
    return first if count >= 2 and 0 <= first <= 23 else None


def _first_hour_from_blocks(grid: HourGrid, blocks: list[Block], pairs: dict[int, RecognizedBlock]) -> int | None:
    """눈금 숫자가 없을 때: 블록 시작 시각으로 투표 (AI 시각이 몇 개 틀려도 다수결)."""
    votes: Counter = Counter()
    for i, ai in pairs.items():
        if _valid_hhmm(ai.start):
            position = (blocks[i].y0 - grid.first_line) / grid.spacing
            votes[round((to_minutes(ai.start) - position * 60) / 60)] += 1
    if not votes:
        return None
    first = votes.most_common(1)[0][0]
    return first if 0 <= first <= 23 else None


def _edge_offsets(grid: HourGrid, blocks: list[Block]) -> tuple[float, float]:
    """블록은 눈금선에서 몇 px 떨어져 그려진다. 선에 맞춘 블록들로 위·아래 여백을 잰다."""
    near = EDGE_NEAR_LINE * grid.spacing
    tops, bottoms = [], []
    for b in blocks:
        top_gap = (b.y0 - grid.first_line) % grid.spacing
        if top_gap <= near:
            tops.append(top_gap)
        bottom_gap = (grid.first_line - (b.y1 + 1)) % grid.spacing
        if bottom_gap <= near and not b.touches_bottom:
            bottoms.append(bottom_gap)
    return (median(tops) if tops else 0.0), (median(bottoms) if bottoms else 0.0)


def _band_days(blocks: list[Block], pairs: dict[int, RecognizedBlock]) -> dict[int, str]:
    votes: dict[int, Counter] = {}
    for i, ai in pairs.items():
        if ai.day in ALL_DAYS:
            votes.setdefault(blocks[i].band, Counter())[ai.day] += 1
    known = {band: c.most_common(1)[0][0] for band, c in votes.items()}
    if not known:
        return {}

    # 투표가 없는 칸: 이미 아는 칸과의 거리를 칸 너비로 나눠 요일을 센다 (빈 요일 칸도 건너뜀)
    band_x = {b.band: b.x0 for b in blocks}
    pitch = median(b.x1 - b.x0 + 1 for b in blocks)
    ref_band, ref_day = next(iter(known.items()))
    days = dict(known)
    for band, x in band_x.items():
        if band not in days:
            index = ALL_DAYS.index(ref_day) + round((x - band_x[ref_band]) / pitch)
            if 0 <= index < len(ALL_DAYS):
                days[band] = ALL_DAYS[index]
    return days
