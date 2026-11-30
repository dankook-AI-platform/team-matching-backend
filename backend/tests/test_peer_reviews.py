"""팀원 기여도 평가: 나를 뺀 팀원만 평가, 학생은 자기가 준 것만, 전체는 담당 교수만."""

import pytest

from app.core.config import get_settings
from tests.conftest import auth
from tests.test_api_flow import MORNING, _save_timetable

API = "/api/v1"
PROF = auth("prof", "김교수", "prof@example.com")
OTHER_PROF = auth("prof2", "이교수", "prof2@example.com")


@pytest.fixture(autouse=True)
def admin_env(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "prof@example.com,prof2@example.com")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _student(user):
    return auth(user, user, user + "@example.com")


def _confirmed_team(client, students=("a", "b", "c")):
    body = {"course_name": "자료구조", "section_number": "01", "semester": "2026-2"}
    section = client.post(f"{API}/sections", json=body, headers=PROF).json()["data"]
    project_body = {"title": "1차", "course_name": "자료구조", "matching_type": "recruit", "team_size": 3, "section_id": section["id"]}
    project = client.post(f"{API}/projects", json=project_body, headers=PROF).json()["data"]
    for s in students:
        _save_timetable(client, s, MORNING)
        client.post(f"{API}/sections/join", json={"code": section["invite_code"]}, headers=_student(s))
        client.post(f"{API}/projects/{project['id']}/join", json={}, headers=_student(s))
    run_id = client.post(f"{API}/projects/{project['id']}/matching-runs", headers=PROF).json()["data"]["id"]
    client.post(f"{API}/matching-runs/{run_id}/confirm", headers=PROF)
    team = client.get(f"{API}/projects/{project['id']}/teams", headers=_student("a")).json()["data"][0]
    return project, team


def test_members_review_teammates_but_not_themselves_or_outsiders(client):
    _, team = _confirmed_team(client)
    url = f"{API}/teams/{team['id']}/reviews"
    assert client.put(f"{url}/b", json={"score": 5, "comment": " 자료조사 주도 "}, headers=_student("a")).json()["data"]["comment"] == "자료조사 주도"
    assert client.put(f"{url}/a", json={"score": 5}, headers=_student("a")).json()["error"]["code"] == "SELF_REVIEW"
    assert client.put(f"{url}/zz", json={"score": 5}, headers=_student("a")).json()["error"]["code"] == "NOT_TEAMMATE"
    assert client.put(f"{url}/b", json={"score": 6}, headers=_student("a")).status_code == 422
    assert client.put(f"{url}/a", json={"score": 3}, headers=_student("outsider")).status_code == 403

    client.put(f"{url}/b", json={"score": 4}, headers=_student("a"))  # 진행 중에 고칠 수 있다
    assert client.get(f"{url}/mine", headers=_student("a")).json()["data"] == [{"score": 4, "comment": None, "reviewee_id": "b"}]


def test_students_see_only_what_they_gave_and_only_owner_sees_totals(client):
    project, team = _confirmed_team(client)
    url = f"{API}/teams/{team['id']}/reviews"
    client.put(f"{url}/b", json={"score": 5, "comment": "발표 준비"}, headers=_student("a"))
    client.put(f"{url}/b", json={"score": 3}, headers=_student("c"))
    client.put(f"{url}/a", json={"score": 4}, headers=_student("b"))

    assert client.get(f"{url}/mine", headers=_student("b")).json()["data"] == [{"score": 4, "comment": None, "reviewee_id": "a"}]  # b가 받은 평가는 안 보인다
    assert client.get(f"{url}/mine", headers=_student("c")).json()["data"][0]["reviewee_id"] == "b"  # c는 a가 b에게 준 평가를 못 본다
    for headers in (_student("b"), OTHER_PROF):
        assert client.get(f"{API}/projects/{project['id']}/contributions", headers=headers).status_code == 403

    totals = client.get(f"{API}/projects/{project['id']}/contributions", headers=PROF).json()["data"][0]["members"]
    by_id = {m["user_id"]: m for m in totals}
    assert (by_id["b"]["average"], by_id["b"]["review_count"], by_id["b"]["expected_count"]) == (4.0, 2, 2)
    assert {r["comment"] for r in by_id["b"]["reviews"]} == {"발표 준비", None}
    assert by_id["c"]["average"] is None and by_id["c"]["review_count"] == 0


def test_reviews_disappear_with_the_team_on_regroup(client):
    project, team = _confirmed_team(client)
    client.put(f"{API}/teams/{team['id']}/reviews/b", json={"score": 5}, headers=_student("a"))
    client.post(f"{API}/projects/{project['id']}/reopen", headers=PROF)
    assert client.get(f"{API}/projects/{project['id']}/contributions", headers=PROF).json()["data"] == []
