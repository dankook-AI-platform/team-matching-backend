import pytest

from app.core.config import get_settings
from tests.conftest import auth
from tests.test_api_flow import MORNING, _save_timetable

API = "/api/v1"
PROF = auth("prof", "김교수", "prof@example.com")


@pytest.fixture(autouse=True)
def admin_email(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "Prof@example.com")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _section(client):
    body = {"course_name": "자료구조", "section_number": "01", "semester": "2026-2"}
    res = client.post(f"{API}/sections", json=body, headers=PROF)
    assert res.status_code == 201, res.text
    return res.json()["data"]


def test_only_admins_open_sections_and_students_join_by_code(client):
    assert client.get(f"{API}/users/me", headers=PROF).json()["data"]["is_admin"] is True
    body = {"course_name": "자료구조", "section_number": "01", "semester": "2026-2"}
    assert client.post(f"{API}/sections", json=body, headers=auth("a")).json()["error"]["code"] == "FORBIDDEN"

    section = _section(client)
    code = section["invite_code"]
    assert client.post(f"{API}/sections", json=body, headers=PROF).json()["error"]["code"] == "SECTION_EXISTS"

    assert client.get(f"{API}/sections/invites/WRONG", headers=auth("a")).json()["error"]["code"] == "INVITE_NOT_FOUND"
    preview = client.get(f"{API}/sections/invites/{code.lower()}", headers=auth("a")).json()["data"]
    assert preview["invite_code"] is None  # 학생에게는 코드를 돌려주지 않는다
    assert client.post(f"{API}/sections/join", json={"code": code}, headers=auth("a")).status_code == 200
    assert client.post(f"{API}/sections/join", json={"code": code}, headers=auth("a")).json()["error"]["code"] == "ALREADY_JOINED"

    assert [s["id"] for s in client.get(f"{API}/sections", headers=auth("a")).json()["data"]] == [section["id"]]
    assert client.get(f"{API}/sections", headers=auth("b")).json()["data"] == []
    assert client.get(f"{API}/sections/{section['id']}/students", headers=auth("a")).status_code == 403


def test_section_projects_are_private_and_runs_record_excluded_students(client):
    section = _section(client)
    for user, consent in (("a", True), ("b", True), ("c", False)):
        _save_timetable(client, user, MORNING, consent)
        client.post(f"{API}/sections/join", json={"code": section["invite_code"]}, headers=auth(user))
    _save_timetable(client, "outsider", MORNING)  # 같은 과목이지만 분반에 참여하지 않음

    body = {"title": "1차", "course_name": "자료구조", "matching_type": "auto", "team_size": 2, "section_id": section["id"]}
    assert client.post(f"{API}/projects", json=body, headers=auth("a")).json()["error"]["code"] == "FORBIDDEN"
    project = client.post(f"{API}/projects", json=body, headers=PROF).json()["data"]
    assert client.get(f"{API}/projects/{project['id']}", headers=auth("outsider")).status_code == 403
    assert [p["id"] for p in client.get(f"{API}/sections/{section['id']}/projects", headers=auth("a")).json()["data"]] == [project["id"]]

    students = client.get(f"{API}/sections/{section['id']}/students", headers=PROF).json()["data"]
    assert {s["user_id"]: (s["has_course"], s["share_consent"]) for s in students} == {"a": (True, True), "b": (True, True), "c": (True, False)}

    run_id = client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"]["id"]
    run = client.get(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"][0]
    assert run["id"] == run_id and run["status"] == "done"
    assert sorted(p["user_id"] for p in run["participants"]) == ["a", "b"]  # outsider는 분반 밖이라 제외
    assert run["excluded"] == [{"user_id": "c", "display_name": "c", "reasons": ["공유 미동의"]}]
    assert run["conditions"] == {"team_size": 2, "min_meeting_minutes": 60}
    assert run["teams"][0]["common_windows"]  # 오후 전체가 공통으로 빈다

    mine = client.get(f"{API}/projects/{project['id']}", headers=auth("a")).json()["data"]
    assert (mine["run_status"], mine["was_target"], mine["target_count"]) == ("done", True, 2)
    assert client.get(f"{API}/projects/{project['id']}", headers=auth("c")).json()["data"]["was_target"] is False
