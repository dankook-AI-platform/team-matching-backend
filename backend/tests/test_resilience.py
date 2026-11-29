from datetime import datetime, timedelta, timezone

import httpx
import pytest
from google.genai import errors

from app.ai.gemini_recognizer import GeminiTimetableRecognizer
from app.ai.timetable_recognizer import RecognizedTimetable
from app.core.database import SessionLocal
from app.core.errors import AppError
from app.domains.matching.service import fail_interrupted_runs
from app.models import MatchingRun, Project
from tests.conftest import auth


def _recognizer(outcomes):
    """outcomes를 차례로 돌려주거나 던지는 가짜 호출, 호출된 모델 목록을 남긴다."""
    recognizer = object.__new__(GeminiTimetableRecognizer)
    recognizer._models = ["lite", "flash"]
    calls = []

    def fake_call(model, image, mime_type):
        calls.append(model)
        outcome = outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    recognizer._call = fake_call
    return recognizer, calls


def overload():
    return errors.ServerError(503, {"error": {"message": "overloaded"}})


def test_overload_falls_back_to_next_model():
    result = RecognizedTimetable(semester=None, blocks=[])
    recognizer, calls = _recognizer([overload(), result])
    assert recognizer.recognize(b"x", "image/png") is result
    assert calls == ["lite", "flash"]


def test_each_model_is_tried_once_then_gives_up():
    recognizer, calls = _recognizer([overload(), httpx.ReadTimeout("t")])
    with pytest.raises(AppError) as exc:
        recognizer.recognize(b"x", "image/png")
    assert exc.value.code == "AI_RECOGNITION_FAILED" and calls == ["lite", "flash"]


def test_bad_request_stops_without_trying_other_models():
    recognizer, calls = _recognizer([ValueError("bad schema")])
    with pytest.raises(AppError):
        recognizer.recognize(b"x", "image/png")
    assert calls == ["lite"]


def test_interrupted_runs_are_failed_on_startup(client):
    with SessionLocal() as db:
        project = Project(owner_id="u1", title="t", course_name="c", matching_type="recruit", team_size=2)
        db.add(project)
        db.flush()
        old = datetime.now(timezone.utc) - timedelta(minutes=10)
        runs = [MatchingRun(project_id=project.id, status=s, created_at=old) for s in ("queued", "running", "done")]
        runs.append(MatchingRun(project_id=project.id, status="running"))  # 다른 서버 인스턴스에서 지금 도는 매칭
        db.add_all(runs)
        db.commit()
        assert fail_interrupted_runs(db) == 2
        assert [db.get(MatchingRun, r.id).status for r in runs] == ["failed", "failed", "done", "running"]


def test_oversized_request_rejected_before_reading(client):
    res = client.post(
        "/api/v1/timetables/parse",
        files={"image": ("t.png", b"\0" * (12 * 1024 * 1024), "image/png")},
        headers=auth("u1"),
    )
    assert res.status_code == 413 and res.json()["error"]["code"] == "REQUEST_TOO_LARGE"
