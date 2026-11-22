import time

import httpx
from google import genai
from google.genai import errors, types

from app.ai.timetable_recognizer import RecognizedTimetable
from app.core.config import get_settings
from app.core.errors import AppError

PROMPT = """이 이미지는 대학생의 주간 시간표 캡처다. 색이 칠해진 수업 블록을 하나도 빠짐없이, 블록마다 하나씩 적어라.
같은 과목이 여러 요일·여러 번 있어도 합치지 말고 블록마다 따로 적는다.
- name: 블록 안 과목명 그대로 (줄바꿈은 이어 붙임)
- day: 블록이 놓인 요일 열. MON, TUE, WED, THU, FRI, SAT, SUN 중 하나
- start, end: 24시간 HH:MM. 왼쪽 시간 눈금 기준 (오후 1시는 13:00)
- room: 블록 안 강의실. 없으면 null
- box_2d: 블록의 [ymin, xmin, ymax, xmax], 이미지 크기 대비 0~1000
- hour_labels: 왼쪽 시간 눈금 숫자 전부. text는 보이는 그대로(예: "9", "1"), y는 숫자 중심의 세로 위치(0~1000)
- semester: 학기 표기(예: 2026-2)가 보이면 넣고, 없으면 null
시간표 칸 밖에 따로 적힌 과목(시간 없는 온라인 강의 등)은 box_2d와 시간을 null로 적는다.
읽을 수 없는 값은 추측하지 말고 null로 두고 uncertain을 true로 한다."""

RETRY_ROUNDS = 2
RETRY_DELAY_SECONDS = 1.5


class GeminiTimetableRecognizer:
    def __init__(self) -> None:
        settings = get_settings()
        if not settings.gemini_api_key:
            raise AppError(503, "AI_NOT_CONFIGURED", "시간표 인식 기능이 설정되지 않았습니다.")
        self._client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_seconds * 1000)),  # 밀리초
        )
        # 쉼표로 여러 개를 적으면 앞 모델이 과부하(5xx)일 때 다음 모델로 넘어간다
        self._models = [m.strip() for m in settings.gemini_model.split(",") if m.strip()]

    def recognize(self, image: bytes, mime_type: str) -> RecognizedTimetable:
        last_error: Exception | None = None
        for attempt in range(RETRY_ROUNDS):
            if attempt:
                time.sleep(RETRY_DELAY_SECONDS)
            for model in self._models:
                try:
                    return self._call(model, image, mime_type)
                except errors.ServerError as exc:  # 과부하(5xx)는 금방 돌아오므로 잠시 뒤 한 바퀴 더 돈다
                    last_error = exc
                except httpx.TimeoutException as exc:
                    last_error = exc
                except Exception as exc:  # 공급자 에러 형식이 제각각이라 한 가지로 감싼다
                    last_error = exc
                    break
            if not isinstance(last_error, errors.ServerError):  # 타임아웃·기타 에러는 다시 돌면 대기만 길어진다
                break
        raise AppError(502, "AI_RECOGNITION_FAILED", "시간표를 인식하지 못했습니다. 다시 시도해 주세요.") from last_error

    def _call(self, model: str, image: bytes, mime_type: str) -> RecognizedTimetable:
        response = self._client.models.generate_content(
            model=model,
            contents=[types.Part.from_bytes(data=image, mime_type=mime_type), PROMPT],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=RecognizedTimetable,
                temperature=0,
                # 정확한 시간은 픽셀로 다시 계산하므로 깊게 생각할 필요가 없다 (Flash 기준 37초 → 5초 안팎)
                thinking_config=types.ThinkingConfig(thinking_level="minimal"),
            ),
        )
        return RecognizedTimetable.model_validate_json(response.text)
