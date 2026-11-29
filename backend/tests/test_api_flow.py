import io

from PIL import Image

from app.ai.timetable_recognizer import RecognizedBlock, RecognizedTimetable
from app.domains.timetables.router import get_recognizer_factory
from app.main import app
from tests.conftest import auth


def _png(width: int, height: int) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), (255, 255, 255)).save(buf, format="PNG")
    return buf.getvalue()


PNG = _png(400, 400)
MORNING = [{"course_name": "자료구조", "day": d, "start": "09:00", "end": "13:00"} for d in ("MON", "TUE", "WED", "THU", "FRI")]
AFTERNOON = [{"course_name": "자료 구조", "day": d, "start": "13:00", "end": "21:00"} for d in ("MON", "TUE", "WED", "THU", "FRI")]


def _save_timetable(client, user_id, entries, consent=True):
    res = client.put("/api/v1/timetables/me", json={"semester": "2026-2", "share_consent": consent, "entries": entries}, headers=auth(user_id))
    assert res.status_code == 200, res.text


def _create_project(client, owner, matching_type, team_size=2):
    body = {"title": "팀 프로젝트 1차", "course_name": "자료구조", "matching_type": matching_type, "team_size": team_size}
    res = client.post("/api/v1/projects", json=body, headers=auth(owner))
    assert res.status_code == 201, res.text
    return res.json()["data"]["id"]


def test_requests_without_token_are_rejected(client):
    res = client.get("/api/v1/users/me")
    assert res.status_code == 401
    assert res.json() == {"success": False, "error": {"code": "UNAUTHORIZED", "message": "로그인이 필요합니다."}}


def test_parse_uses_recognizer_then_cache(client):
    calls = []

    class FakeRecognizer:
        def recognize(self, image, mime_type):
            calls.append(mime_type)
            return RecognizedTimetable(
                semester="2026-2",
                blocks=[
                    RecognizedBlock(name="자료구조", day=d, start="09:00", end="10:30", room=None, box_2d=None, uncertain=False)
                    for d in ("MON", "WED")
                ],
            )

    app.dependency_overrides[get_recognizer_factory] = lambda: FakeRecognizer
    try:
        first = client.post("/api/v1/timetables/parse", files={"image": ("t.png", PNG, "image/png")}, headers=auth("u1"))
        second = client.post("/api/v1/timetables/parse", files={"image": ("t.png", PNG, "image/png")}, headers=auth("u1"))
        bad = client.post("/api/v1/timetables/parse", files={"image": ("t.txt", b"hello", "text/plain")}, headers=auth("u1"))
    finally:
        app.dependency_overrides.clear()

    assert first.status_code == 200, first.text
    data = first.json()["data"]
    assert [e["day"] for e in data["entries"]] == ["MON", "WED"]
    assert all(e["needs_review"] for e in data["entries"])  # 강의실 없음
    assert second.json()["data"]["from_cache"] is True
    assert calls == ["image/png"]
    assert bad.json()["error"]["code"] == "IMAGE_FORMAT"


def test_invalid_time_range_is_rejected(client):
    res = client.put("/api/v1/users/me/busy-intervals", json={"intervals": [{"label": "알바", "day": "MON", "start": "18:00", "end": "17:00"}]}, headers=auth("u1"))
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


def test_recruit_flow_end_to_end(client):
    students = ["a", "b", "c", "d"]
    for i, s in enumerate(students):
        _save_timetable(client, s, MORNING if i % 2 == 0 else AFTERNOON)
    project_id = _create_project(client, "prof", "recruit")

    for s in students:
        assert client.post(f"/api/v1/projects/{project_id}/join", headers=auth(s)).status_code == 200
    assert client.post(f"/api/v1/projects/{project_id}/join", headers=auth("a")).json()["error"]["code"] == "ALREADY_JOINED"
    assert client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("a")).status_code == 403

    started = client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("prof"))
    assert started.status_code == 202, started.text
    run_id = started.json()["data"]["id"]

    run = client.get(f"/api/v1/matching-runs/{run_id}", headers=auth("prof")).json()["data"]
    assert run["status"] == "done" and run["progress"] == 100 and run["matching_type"] == "recruit"
    teams = run["teams"]
    assert len(teams) == 2
    for team in teams:
        assert team["weekly_common_minutes"] > 0  # 오전반끼리, 오후반끼리 묶임
        assert team["meeting_slots"]

    assert client.post(f"/api/v1/projects/{project_id}/join", headers=auth("late")).json()["error"]["code"] == "RECRUIT_CLOSED"

    confirmed = client.post(f"/api/v1/matching-runs/{run_id}/confirm", headers=auth("prof"))
    assert confirmed.status_code == 200, confirmed.text
    assert len(confirmed.json()["data"]) == 2

    mine = client.get(f"/api/v1/projects/{project_id}/teams", headers=auth("a")).json()["data"]
    assert len(mine) == 1 and "a" in [m["user_id"] for m in mine[0]["members"]]
    team_id = mine[0]["id"]
    other_team = next(t["id"] for t in confirmed.json()["data"] if t["id"] != team_id)
    assert client.get(f"/api/v1/teams/{other_team}/meeting-slots", headers=auth("a")).status_code == 403
    assert client.get(f"/api/v1/teams/{team_id}/meeting-slots", headers=auth("a")).status_code == 200
    assert client.post(f"/api/v1/matching-runs/{run_id}/confirm", headers=auth("prof")).json()["error"]["code"] == "ALREADY_CONFIRMED"


def test_auto_flow_targets_consenting_students_of_the_course(client):
    for s in ["a", "b", "c", "d"]:
        _save_timetable(client, s, MORNING)
    _save_timetable(client, "no_consent", MORNING, consent=False)
    _save_timetable(client, "other_course", [{"course_name": "운영체제", "day": "MON", "start": "09:00", "end": "10:00"}])

    project_id = _create_project(client, "prof", "auto")
    assert client.post(f"/api/v1/projects/{project_id}/join", headers=auth("a")).json()["error"]["code"] == "NOT_RECRUIT"

    run_id = client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("prof")).json()["data"]["id"]
    run = client.get(f"/api/v1/matching-runs/{run_id}", headers=auth("prof")).json()["data"]
    members = sorted(m["user_id"] for t in run["teams"] for m in t["members"])
    assert members == ["a", "b", "c", "d"]


def test_busy_intervals_reduce_meeting_slots(client):
    for s in ["a", "b"]:
        _save_timetable(client, s, MORNING)
    client.put("/api/v1/users/me/busy-intervals", json={"intervals": [{"label": "알바", "day": d, "start": "13:00", "end": "21:00"} for d in ("MON", "TUE", "WED", "THU")]}, headers=auth("a"))
    project_id = _create_project(client, "prof", "auto")
    run_id = client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("prof")).json()["data"]["id"]
    team = client.get(f"/api/v1/matching-runs/{run_id}", headers=auth("prof")).json()["data"]["teams"][0]
    assert {s["day"] for s in team["meeting_slots"]} == {"FRI"}


def test_not_enough_participants(client):
    project_id = _create_project(client, "prof", "recruit")
    res = client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("prof"))
    assert res.json()["error"]["code"] == "NOT_ENOUGH_PARTICIPANTS"


def test_image_resolution_is_checked_before_analysis(client):
    def parse(data):
        return client.post("/api/v1/timetables/parse", files={"image": ("t.png", data, "image/png")}, headers=auth("u1")).json()["error"]["code"]

    assert parse(_png(6000, 4000)) == "IMAGE_TOO_LARGE"  # 용량은 작아도 해상도가 크면 거부
    assert parse(_png(20000, 10000)) == "IMAGE_TOO_LARGE"  # 압축 폭탄 수준
    assert parse(_png(150, 150)) == "IMAGE_TOO_SMALL"


def test_roles_are_chosen_and_balanced(client):
    for s in ("a", "b", "c", "d"):
        _save_timetable(client, s, MORNING)
    body = {"title": "팀플", "course_name": "자료구조", "matching_type": "recruit", "team_size": 2, "roles": ["개발", "디자인"]}
    project_id = client.post("/api/v1/projects", json=body, headers=auth("prof")).json()["data"]["id"]

    joined = client.post(f"/api/v1/projects/{project_id}/join", json={"role": "개발"}, headers=auth("a")).json()["data"]
    assert joined["my_role"] == "개발" and joined["roles"] == ["개발", "디자인"]
    client.post(f"/api/v1/projects/{project_id}/join", headers=auth("b"))  # 역할 없이 신청 후 따로 고름
    for s, role in (("b", "개발"), ("c", "디자인"), ("d", "디자인")):
        if s != "b":
            client.post(f"/api/v1/projects/{project_id}/join", headers=auth(s))
        assert client.put(f"/api/v1/projects/{project_id}/my-role", json={"role": role}, headers=auth(s)).status_code == 200
    bad = client.put(f"/api/v1/projects/{project_id}/my-role", json={"role": "발표"}, headers=auth("a"))
    assert bad.json()["error"]["code"] == "INVALID_ROLE"

    run_id = client.post(f"/api/v1/projects/{project_id}/matching-runs", headers=auth("prof")).json()["data"]["id"]
    teams = client.get(f"/api/v1/matching-runs/{run_id}", headers=auth("prof")).json()["data"]["teams"]
    for team in teams:
        assert sorted(m["role"] for m in team["members"]) == ["개발", "디자인"] and team["missing_roles"] == []
    closed = client.put(f"/api/v1/projects/{project_id}/my-role", json={"role": "개발"}, headers=auth("c"))
    assert closed.json()["error"]["code"] == "RECRUIT_CLOSED"

    confirmed = client.post(f"/api/v1/matching-runs/{run_id}/confirm", headers=auth("prof")).json()["data"]
    assert all(m["role"] for t in confirmed for m in t["members"])


def test_duplicate_roles_and_roles_on_plain_project_are_rejected(client):
    body = {"title": "팀플", "course_name": "자료구조", "matching_type": "auto", "team_size": 2, "roles": ["개발", "개발"]}
    assert client.post("/api/v1/projects", json=body, headers=auth("prof")).status_code == 422
    project_id = _create_project(client, "prof", "auto")
    res = client.put(f"/api/v1/projects/{project_id}/my-role", json={"role": "개발"}, headers=auth("a"))
    assert res.json()["error"]["code"] == "ROLES_NOT_SET"
