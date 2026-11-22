"""시간표 캡처에서 수업 블록(색이 칠해진 사각형)의 픽셀 위치를 찾는다. AI 호출 없음.

에브리타임류 시간표는 흰색·검은색 바탕 위에 채도가 높은 색 블록을 그린다.
1. 채도가 높은 픽셀만 남긴다 (바탕·격자선·흰 글자는 채도가 낮아 빠진다, 다크 모드도 동일).
2. 요일 칸: 블록의 왼쪽·오른쪽 끝이 세로로 길게 이어지는 x를 찾는다.
4. 1시간 눈금: 바탕과 다른 가로선 중 같은 간격으로 놓인 것들을 찾는다.
3. 칸마다 위에서 아래로 훑어, 색이 끊기는 줄(블록 사이 격자선·빈칸)에서 블록을 나눈다.
"""

import io
from dataclasses import dataclass

import numpy as np
from PIL import Image

MIN_SATURATION = 0.15  # 파스텔 블록까지 잡히는 채도 하한
MIN_VALUE = 0.25  # 너무 어두운 픽셀 제외
MIN_BAND_RATIO = 0.04  # 칸 너비 하한 (이미지 너비 대비)
MIN_BLOCK_RATIO = 0.015  # 블록 높이 하한 (이미지 높이 대비)
MIN_EDGE_RATIO = 0.03  # 칸 경계로 인정할 세로 길이 (글자 높이보다 길게)
MIN_FILL = 0.5  # 블록 안 색 픽셀 비율 하한 (흰 글자 감안)
LINE_CHANGE = 0.8  # 줄의 이 비율 이상이 위 줄과 색이 다르면 격자선(블록 경계)
EDGE_INSET = 2  # 블록 끝에서 몇 px 안쪽 줄을 볼지 (경계 번짐 피하기)
COLOR_JUMP = 40  # 이웃 픽셀 RGB 차이 합이 이보다 크면 다른 블록
LINE_CONTRAST = 12  # 바탕과 밝기 차이가 이보다 크면 격자선 픽셀
LINE_ROW_RATIO = 0.5  # 색 없는 픽셀 중 이 비율 이상이 격자선이면 가로선
MIN_HOUR_RATIO = 0.03  # 1시간 간격 하한 (이미지 높이 대비)
GRID_TOLERANCE = 0.06  # 등간격에서 이 비율(간격 대비) 안이면 같은 격자
MAX_LINES = 80  # 가로선 후보 상한
MAX_ANALYSIS_SIDE = 3000  # 분석할 때 긴 변 최대 픽셀 (휴대폰 원본 캡처는 그대로)


@dataclass
class Block:
    x0: int
    y0: int
    x1: int  # 끝 픽셀 포함
    y1: int
    band: int  # 왼쪽부터 몇 번째 칸 (빈 요일 칸은 세지 않으므로 요일 순서와 다를 수 있음)
    touches_bottom: bool  # 화면 아래에서 잘렸을 수 있음


@dataclass
class HourGrid:
    """1시간 눈금선: y = first_line + k * spacing (k = 0, 1, 2 ...)"""

    first_line: float
    spacing: float
    count: int


@dataclass
class Detection:
    blocks: list[Block]
    size: tuple[int, int]  # (너비, 높이)
    hour_grid: HourGrid | None


def detect(image: bytes) -> Detection:
    rgb = _load_rgb(image)
    mask = _saturated_mask(rgb)
    blocks = _detect_blocks(rgb, mask)
    return Detection(blocks, (rgb.shape[1], rgb.shape[0]), _detect_hour_grid(rgb, mask))


def _detect_blocks(rgb: np.ndarray, mask: np.ndarray) -> list[Block]:
    height = rgb.shape[0]
    blocks: list[Block] = []
    for band_index, (bx0, bx1) in enumerate(_find_bands(mask, rgb)):
        inner = slice(bx0 + EDGE_INSET, bx1 - EDGE_INSET + 1)
        # 줄마다 블록인지: 양 끝 중 하나가 색이면 블록 (흰 글자는 여백 때문에 양 끝에 동시에 닿지 않음)
        row_on = mask[:, inner][:, [0, -1]].any(axis=1)
        # 블록 사이 격자선: 블록 색과 섞여 색이 남아 있을 수 있지만, 줄 전체가 한꺼번에 색이 바뀐다.
        # 글자 줄은 글자 픽셀만 바뀌므로 '줄의 대부분이 위 줄과 다른 곳'만 경계로 본다.
        # 2줄 위와 비교: 확대·압축으로 1px 선이 2~3줄에 번져도 잡힌다
        band_rgb = rgb[:, inner]
        changed = np.abs(band_rgb[2:] - band_rgb[:-2]).sum(axis=2) > COLOR_JUMP
        line_edge = np.concatenate([[False, False], changed.mean(axis=1) >= LINE_CHANGE])
        row_on &= ~line_edge
        for y0, y1 in _runs(row_on):
            tall_enough = y1 - y0 + 1 >= MIN_BLOCK_RATIO * height
            filled = mask[y0 : y1 + 1, bx0 : bx1 + 1].mean() >= MIN_FILL  # 이웃 칸 테두리만 걸린 가짜 블록 제외
            if tall_enough and filled:
                blocks.append(Block(bx0, y0, bx1, y1, band_index, False))

    if blocks:  # 맨 아래까지 닿은 블록은 화면에서 잘렸을 수 있다
        lowest = max(b.y1 for b in blocks)
        for b in blocks:
            b.touches_bottom = b.y1 >= lowest - MIN_BLOCK_RATIO * height
    return blocks


def _detect_hour_grid(rgb: np.ndarray, mask: np.ndarray) -> HourGrid | None:
    """가로 격자선(1시간 간격)을 찾는다. 블록에 가려진 선이 있어도, 보이는 선들이 같은 간격으로 놓인 것을 이용한다."""
    height = rgb.shape[0]
    value = rgb.max(axis=2)
    plain = ~mask
    background = np.median(value[plain])
    line_pixel = plain & (np.abs(value - background) > LINE_CONTRAST)
    line_ratio = line_pixel.sum(axis=1) / np.maximum(plain.sum(axis=1), 1)
    lines = [(a + b) / 2 for a, b in _runs(line_ratio >= LINE_ROW_RATIO)]
    if not 3 <= len(lines) <= MAX_LINES:  # 선이 너무 많으면 시간표가 아닌 이미지 (아래 탐색이 선 수의 세제곱)
        return None

    # 후보 간격(선 두 개 사이 거리) × 기준선마다, 그 등간격 위에 놓이는 선이 가장 많은 조합을 고른다
    best: tuple[int, float, list[float]] = (0, 0.0, [])
    for i, a in enumerate(lines):
        for b in lines[i + 1 :]:
            spacing = b - a
            if spacing < MIN_HOUR_RATIO * height:
                continue
            on_grid = [y for y in lines if abs((y - a) / spacing - round((y - a) / spacing)) <= GRID_TOLERANCE]
            if (len(on_grid), spacing) > (best[0], best[1]):
                best = (len(on_grid), spacing, on_grid)
    count, spacing, on_grid = best
    if count < 3:
        return None

    # 맞는 선들로 간격을 다시 맞춘다 (최소제곱)
    k = np.round((np.array(on_grid) - on_grid[0]) / spacing)
    slope, intercept = np.polyfit(k, on_grid, 1)
    return HourGrid(float(intercept), float(slope), count)


def _load_rgb(image: bytes) -> np.ndarray:
    with Image.open(io.BytesIO(image)) as im:
        # 큰 이미지는 줄여서 분석한다 (메모리). AI 박스·눈금 위치는 0~1000 비율이라 크기가 달라도 맞다.
        im.thumbnail((MAX_ANALYSIS_SIDE, MAX_ANALYSIS_SIDE))
        im = im.convert("RGBA")
        background = Image.new("RGBA", im.size, (255, 255, 255, 255))
        return np.asarray(Image.alpha_composite(background, im).convert("RGB"), dtype=np.int16)


def _saturated_mask(rgb: np.ndarray) -> np.ndarray:
    high = rgb.max(axis=2)
    low = rgb.min(axis=2)
    saturation = (high - low) / np.maximum(high, 1)
    return (saturation >= MIN_SATURATION) & (high >= MIN_VALUE * 255)


def _runs(flags: np.ndarray) -> list[tuple[int, int]]:
    """True가 이어진 구간 [(시작, 끝 포함)]"""
    padded = np.concatenate([[False], flags, [False]])
    edges = np.flatnonzero(padded[1:] != padded[:-1])
    return [(int(s), int(e) - 1) for s, e in zip(edges[::2], edges[1::2])]


def _find_bands(mask: np.ndarray, rgb: np.ndarray) -> list[tuple[int, int]]:
    """요일 칸 찾기. 칸 사이 격자선이 1px뿐이라 단순 투영으로는 이웃 칸이 붙는다.
    블록의 왼쪽·오른쪽 끝은 블록 높이만큼 세로로 길게 이어지고, 블록 안 글자의 테두리는
    글자 높이만큼만 이어지므로 '세로로 가장 길게 이어진 길이'로 거른다."""
    height, width = mask.shape
    padded = np.pad(mask, ((0, 0), (1, 1)))
    rising = padded[:, 1:-1] & ~padded[:, :-2]  # 이 픽셀에서 색이 시작됨
    falling = padded[:, 1:-1] & ~padded[:, 2:]  # 이 픽셀에서 색이 끝남
    # 틈 없이 붙은 이웃 칸 블록: 둘 다 색이지만 색이 확 바뀌는 곳도 경계
    jump = (np.abs(np.diff(rgb, axis=1)).sum(axis=2) > COLOR_JUMP) & mask[:, 1:] & mask[:, :-1]
    rising[:, 1:] |= jump
    falling[:, :-1] |= jump

    threshold = max(MIN_EDGE_RATIO * height, 12)
    lefts = _peaks(_longest_vertical_run(rising), threshold)
    rights = _peaks(_longest_vertical_run(falling), threshold)

    bands: list[tuple[int, int]] = []
    for left in lefts:
        right = next((r for r in rights if r - left + 1 >= MIN_BAND_RATIO * width), None)
        # 확대·압축된 캡처는 칸 사이 1px 선이 번져 앞 칸 끝과 1~2px 겹칠 수 있다
        if right is not None and (not bands or left >= bands[-1][1] - 2):
            bands.append((left, right))
    return bands


def _longest_vertical_run(edges: np.ndarray) -> np.ndarray:
    """x마다 True가 세로로 가장 길게 이어진 길이."""
    longest = np.zeros(edges.shape[1], dtype=int)
    current = np.zeros(edges.shape[1], dtype=int)
    for row in edges:
        current = np.where(row, current + 1, 0)
        np.maximum(longest, current, out=longest)
    return longest


def _peaks(counts: np.ndarray, threshold: float) -> list[int]:
    """기준 이상인 x 중 서로 3px 안에 붙은 것은 가장 큰 하나만."""
    picked: list[int] = []
    for x in np.flatnonzero(counts >= threshold):
        x = int(x)
        if picked and x - picked[-1] <= 3:
            if counts[x] > counts[picked[-1]]:
                picked[-1] = x
        else:
            picked.append(x)
    return picked
