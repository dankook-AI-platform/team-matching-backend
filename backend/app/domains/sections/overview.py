"""화면이 처음 열릴 때 필요한 팀플 데이터를 한 번에: 분반마다·팀플마다 따로 요청하던 것을 HTTP 왕복 한 번으로 묶는다."""

from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.domains.matching import service as matching_service
from app.domains.matching.schemas import MatchingRunOut
from app.domains.projects import service as project_service
from app.domains.projects.schemas import ProjectOut
from app.domains.sections import service as section_service
from app.domains.sections.schemas import StudentOut
from app.domains.teams import service as team_service
from app.domains.teams.schemas import TeamOut
from app.models import User


class OverviewTeam(TeamOut):
    project_id: int
    matching_run_id: int | None


class Overview(BaseModel):
    projects: list[ProjectOut]
    students: dict[str, list[StudentOut]]  # 내가 연 분반만: 분반 id → 수강생
    runs: list[MatchingRunOut]  # 내가 연 팀플의 매칭 기록
    teams: list[OverviewTeam]  # 확정된 팀플 중 내 팀 (학생)


def build_overview(db: Session, user: User) -> Overview:
    projects: list[ProjectOut] = []
    students: dict[str, list[StudentOut]] = {}
    runs: list[MatchingRunOut] = []
    teams: list[OverviewTeam] = []
    for section in section_service.list_my_sections(db, user):
        section_projects = project_service.list_section_projects(db, user, section.id)
        projects += section_projects
        if section.is_owner:
            students[str(section.id)] = section_service.list_students(db, user, section.id)
        for project in section_projects:
            if project.is_owner:
                runs += matching_service.list_runs(db, user, project.id)
            elif project.status == "confirmed":
                teams += [
                    OverviewTeam(**team.model_dump(), project_id=project.id, matching_run_id=project.confirmed_run_id)
                    for team in team_service.list_project_teams(db, user, project.id)
                ]
    return Overview(projects=projects, students=students, runs=runs, teams=teams)
