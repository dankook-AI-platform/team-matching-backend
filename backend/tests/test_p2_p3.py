"""알림, 모집 마감·미리 매칭, 회의 시간 투표, 초대 코드 재발급·만료, 한 번에 받는 overview."""

from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models import Section
from tests.conftest import auth
from tests.test_api_flow import MORNING, _save_timetable

API = "/api/v1"
PROF = auth("prof", "김교수", "prof@example.com")


@pytest.fixture(autouse=True)
def admin_env(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "prof@example.com")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _student(user):
    return auth(user, user, user + "@example.com")


def _setup(client, students=("a", "b")):
    body = {"course_name": "자료구조", "section_number": "01", "semester": "2026-2"}
    section = client.post(f"{API}/sections", json=body, headers=PROF).json()["data"]
    for s in students:
        _save_timetable(client, s, MORNING)
        client.post(f"{API}/sections/join", json={"code": section["invite_code"]}, headers=_student(s))
    project_body = {"title": "1차", "course_name": "자료구조", "matching_type": "recruit", "team_size": 2, "section_id": section["id"]}
    project = client.post(f"{API}/projects", json=project_body, headers=PROF).json()["data"]
    for s in students:
        client.post(f"{API}/projects/{project['id']}/join", json={}, headers=_student(s))
    return section, project


def test_preview_keeps_recruitment_open_and_manual_close_reopen(client):
    _, project = _setup(client)
    run = client.post(f"{API}/projects/{project['id']}/matching-runs?preview=true", headers=PROF).json()["data"]
    assert run["preview"] is True
    assert client.get(f"{API}/projects/{project['id']}", headers=PROF).json()["data"]["status"] == "open"

    closed = client.put(f"{API}/projects/{project['id']}/recruitment", json={"open": False}, headers=PROF).json()["data"]
    assert closed["status"] == "closed"
    assert client.post(f"{API}/projects/{project['id']}/join", json={}, headers=_student("c")).status_code in (400, 403)
    assert client.put(f"{API}/projects/{project['id']}/recruitment", json={"open": True}, headers=PROF).json()["data"]["status"] == "open"
    assert client.put(f"{API}/projects/{project['id']}/recruitment", json={"open": False}, headers=_student("a")).status_code == 403


def test_notifications_votes_and_meeting(client):
    _, project = _setup(client)
    note = client.get(f"{API}/users/me/notifications", headers=_student("a")).json()["data"]
    assert [n["kind"] for n in note] == ["project"] and note[0]["unread"]

    run_id = client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"]["id"]
    assert client.get(f"{API}/users/me/notifications", headers=PROF).json()["data"][0]["kind"] == "matching"
    client.post(f"{API}/matching-runs/{run_id}/confirm", headers=PROF)

    note = client.get(f"{API}/users/me/notifications", headers=_student("a")).json()["data"]
    assert note[0]["kind"] == "team" and note[0]["unread"]
    client.post(f"{API}/users/me/notifications/read", headers=_student("a"))
    assert not any(n["unread"] for n in client.get(f"{API}/users/me/notifications", headers=_student("a")).json()["data"])

    team = client.get(f"{API}/projects/{project['id']}/teams", headers=_student("a")).json()["data"][0]
    slot = "MON-13:00-15:00"
    assert client.put(f"{API}/teams/{team['id']}/votes", json={"slots": ["bad"]}, headers=_student("a")).json()["error"]["code"] == "INVALID_SLOT"
    client.put(f"{API}/teams/{team['id']}/votes", json={"slots": [slot]}, headers=_student("a"))
    voted = client.put(f"{API}/teams/{team['id']}/votes", json={"slots": [slot]}, headers=_student("b")).json()["data"]
    assert sorted(voted["votes"][slot]) == ["a", "b"]
    assert client.put(f"{API}/teams/{team['id']}/votes", json={"slots": [slot]}, headers=_student("c")).status_code == 403

    chosen = client.put(f"{API}/teams/{team['id']}/meeting", json={"day": "MON", "start": "13:00", "end": "15:00"}, headers=_student("b")).json()["data"]
    assert chosen["meeting"] == {"day": "MON", "start": "13:00", "end": "15:00"}
    assert client.put(f"{API}/teams/{team['id']}/meeting", headers=_student("a")).json()["data"]["meeting"] is None

    # 재편성하면 팀과 함께 투표도 사라진다
    assert client.post(f"{API}/projects/{project['id']}/reopen", headers=PROF).status_code == 200


def test_invite_code_reissue_and_expiry(client):
    section, _ = _setup(client, ())
    old = section["invite_code"]
    renewed = client.post(f"{API}/sections/{section['id']}/invite-code", json={"expires_in_days": 7}, headers=PROF).json()["data"]
    assert renewed["invite_code"] != old and renewed["invite_expires_at"]
    assert client.get(f"{API}/sections/invites/{old}", headers=_student("z")).json()["error"]["code"] == "INVITE_NOT_FOUND"
    assert client.get(f"{API}/sections/invites/{renewed['invite_code']}", headers=_student("z")).status_code == 200

    with SessionLocal() as db:  # 만료된 것처럼 시간을 되돌린다
        db.get(Section, section["id"]).invite_expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    assert client.post(f"{API}/sections/join", json={"code": renewed["invite_code"]}, headers=_student("z")).json()["error"]["code"] == "INVITE_EXPIRED"
    assert client.post(f"{API}/sections/{section['id']}/invite-code", json={}, headers=_student("z")).status_code == 403


def test_overview_bundles_everything_in_one_call(client):
    section, project = _setup(client)
    run_id = client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"]["id"]
    client.post(f"{API}/matching-runs/{run_id}/confirm", headers=PROF)

    prof = client.get(f"{API}/sections/overview", headers=PROF).json()["data"]
    assert [p["id"] for p in prof["projects"]] == [project["id"]]
    assert sorted(s["user_id"] for s in prof["students"][str(section["id"])]) == ["a", "b"]
    assert [r["id"] for r in prof["runs"]] == [run_id] and prof["teams"] == []

    student = client.get(f"{API}/sections/overview", headers=_student("a")).json()["data"]
    assert student["students"] == {} and student["runs"] == []
    assert student["teams"][0]["project_id"] == project["id"] and student["teams"][0]["matching_run_id"] == run_id
