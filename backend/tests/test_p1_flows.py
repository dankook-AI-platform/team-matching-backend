"""되돌리기·연락처·교수자 인증 흐름."""

import pytest

from app.core.config import get_settings
from tests.conftest import auth
from tests.test_api_flow import MORNING, _save_timetable

API = "/api/v1"
PROF = auth("prof", "김교수", "prof@example.com")


@pytest.fixture(autouse=True)
def settings_env(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "prof@example.com")
    monkeypatch.setenv("PROFESSOR_CODE", "TEACH-2026")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _student(user):
    return auth(user, user, user + "@example.com")


def _course_with_project(client, students=("a", "b")):
    body = {"course_name": "자료구조", "section_number": "01", "semester": "2026-2"}
    section = client.post(f"{API}/sections", json=body, headers=PROF).json()["data"]
    project_body = {"title": "1차", "course_name": "자료구조", "matching_type": "recruit", "team_size": 2, "section_id": section["id"]}
    project = client.post(f"{API}/projects", json=project_body, headers=PROF).json()["data"]
    for s in students:
        _save_timetable(client, s, MORNING)
        client.post(f"{API}/sections/join", json={"code": section["invite_code"]}, headers=_student(s))
        client.post(f"{API}/projects/{project['id']}/join", json={}, headers=_student(s))
    return section, project


def test_professor_code_promotes_without_redeploy(client):
    me = _student("t")
    assert client.get(f"{API}/users/me", headers=me).json()["data"]["is_admin"] is False
    wrong = client.post(f"{API}/users/me/professor", json={"code": "nope"}, headers=me).json()
    assert wrong["error"]["code"] == "PROFESSOR_CODE_INVALID"
    assert client.post(f"{API}/users/me/professor", json={"code": " TEACH-2026 "}, headers=me).json()["data"]["is_admin"] is True
    body = {"course_name": "운영체제", "section_number": "02", "semester": "2026-2"}
    assert client.post(f"{API}/sections", json=body, headers=me).status_code == 201


def test_student_cancels_application_and_leaves_course(client):
    section, project = _course_with_project(client, ("a",))
    assert client.delete(f"{API}/projects/{project['id']}/join", headers=_student("a")).json()["data"]["joined"] is False
    assert client.delete(f"{API}/projects/{project['id']}/join", headers=_student("a")).json()["error"]["code"] == "NOT_JOINED"

    client.post(f"{API}/projects/{project['id']}/join", json={}, headers=_student("a"))
    assert client.delete(f"{API}/sections/{section['id']}/membership", headers=_student("a")).json()["data"] is True
    assert client.get(f"{API}/sections", headers=_student("a")).json()["data"] == []
    assert client.get(f"{API}/projects/{project['id']}", headers=PROF).json()["data"]["applicant_count"] == 0  # 신청도 함께 빠짐


def test_professor_edits_until_matching_then_reopens_confirmed_teams(client):
    section, project = _course_with_project(client)
    edit = {"title": "1차 (수정)", "team_size": 2, "min_meeting_minutes": 90}
    assert client.put(f"{API}/projects/{project['id']}", json=edit, headers=PROF).json()["data"]["title"] == "1차 (수정)"
    assert client.put(f"{API}/projects/{project['id']}", json=edit, headers=_student("a")).status_code == 403

    run_id = client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"]["id"]
    assert client.put(f"{API}/projects/{project['id']}", json=edit, headers=PROF).json()["error"]["code"] == "PROJECT_LOCKED"
    assert client.delete(f"{API}/projects/{project['id']}/join", headers=_student("a")).json()["error"]["code"] == "RECRUIT_CLOSED"
    client.post(f"{API}/matching-runs/{run_id}/confirm", headers=PROF)

    team = client.get(f"{API}/projects/{project['id']}/teams", headers=_student("a")).json()["data"][0]
    assert {m["email"] for m in team["members"]} == {"a@example.com", "b@example.com"}  # 확정된 팀원끼리 연락처

    reopened = client.post(f"{API}/projects/{project['id']}/reopen", headers=PROF).json()["data"]
    assert reopened["status"] == "done"
    assert client.get(f"{API}/projects/{project['id']}/teams", headers=_student("a")).json()["data"] == []
    assert client.post(f"{API}/matching-runs/{run_id}/confirm", headers=PROF).status_code == 200  # 다시 확정 가능


def test_professor_removes_student_and_deletes_course(client):
    section, project = _course_with_project(client)
    assert client.delete(f"{API}/sections/{section['id']}/students/a", headers=_student("b")).status_code == 403
    assert client.delete(f"{API}/sections/{section['id']}/students/a", headers=PROF).json()["data"] is True
    assert [s["user_id"] for s in client.get(f"{API}/sections/{section['id']}/students", headers=PROF).json()["data"]] == ["b"]

    client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF)
    assert client.delete(f"{API}/sections/{section['id']}", headers=PROF).json()["data"] is True
    assert client.get(f"{API}/sections", headers=PROF).json()["data"] == []
    assert client.get(f"{API}/projects/{project['id']}", headers=PROF).status_code == 404
