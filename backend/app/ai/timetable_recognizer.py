"""시간표 이미지 인식 인터페이스. 공급자(Gemini 등)를 바꿔도 이 형태만 지키면 된다.

AI는 글자(과목명·강의실·요일·시간 눈금 숫자)와 대략의 위치만 맡는다.
정확한 시간은 block_detector가 픽셀로 잰 블록·눈금선 위치로 다시 계산한다.
"""

from typing import Protocol

from pydantic import BaseModel, field_validator

_DAY_ALIASES = {
    "MON": "MON", "TUE": "TUE", "WED": "WED", "THU": "THU", "FRI": "FRI", "SAT": "SAT", "SUN": "SUN",
    "월": "MON", "화": "TUE", "수": "WED", "목": "THU", "금": "FRI", "토": "SAT", "일": "SUN",
}


def normalize_day(value: str | None) -> str | None:
    """'Mon', 'monday', '월' → 'MON'. 모르면 None."""
    if not value:
        return None
    text = value.strip()
    return _DAY_ALIASES.get(text[:3].upper()) or _DAY_ALIASES.get(text[:1])


class RecognizedBlock(BaseModel):
    """색 블록 하나. 여러 요일 수업도 블록마다 따로."""

    name: str | None
    day: str | None  # MON..SUN
    start: str | None  # HH:MM (24시간)
    end: str | None
    room: str | None
    box_2d: list[int] | None  # [ymin, xmin, ymax, xmax], 이미지 크기 대비 0~1000
    uncertain: bool  # 모델이 스스로 확신이 없다고 표시한 경우

    @field_validator("day")
    @classmethod
    def _normalize_day(cls, value: str | None) -> str | None:
        return normalize_day(value)


class HourLabel(BaseModel):
    """왼쪽 시간 눈금 숫자 하나 (예: '9', '1')."""

    text: str
    y: int  # 숫자 중심의 세로 위치, 이미지 높이 대비 0~1000


class RecognizedTimetable(BaseModel):
    semester: str | None
    blocks: list[RecognizedBlock]
    hour_labels: list[HourLabel] = []


class TimetableRecognizer(Protocol):
    def recognize(self, image: bytes, mime_type: str) -> RecognizedTimetable: ...
