import { Link } from 'react-router';
import { getProjectProgress, matchingTypeLabels } from '../projects/projectStatus';
import { getRecommendedSlots } from '../mocks/teamService';
import EmptyState from './EmptyState';
import { dayLabels } from './timetableLayout';

function CourseSummary({ sections }) {
  return (
    <section className="card dashboard-panel" aria-labelledby="dashboard-courses">
      <h2 id="dashboard-courses">내 수업</h2>
      {sections.length ? (
        <ul className="dashboard-list" role="list">
          {sections.map((section) => (
            <li key={section.id} className="dashboard-course">
              <div>
                <strong>{section.course_name}</strong>
                <p>{section.section_number}분반 · 참여 중</p>
              </div>
              <Link
                className="button button--secondary"
                to={'/courses/' + section.id}
                aria-label={section.course_name + ' ' + section.section_number + '분반 상세'}
              >
                상세
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState message="아직 참여한 수업이 없습니다." />
      )}
      <Link className="button button--secondary dashboard-panel__action" to="/courses/join">
        초대 코드로 수업 참여
      </Link>
    </section>
  );
}

function ProjectSummary({ projects }) {
  return (
    <section className="card dashboard-panel" aria-labelledby="dashboard-projects">
      <h2 id="dashboard-projects">진행 중인 팀플</h2>
      {projects.length ? (
        <ul className="dashboard-list" role="list">
          {projects.map((project) => (
            <li key={project.id}>
              <p>{project.course_name}</p>
              <Link className="dashboard-list__title" to={'/projects/' + project.id}>{project.title}</Link>
              <p>{matchingTypeLabels[project.matching_type]} · {getProjectProgress(project).label}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState message="진행 중인 팀플이 없습니다." />
      )}
    </section>
  );
}

function MeetingSummary({ confirmedTeams }) {
  return (
    <section className="card dashboard-panel" aria-labelledby="dashboard-meetings">
      <h2 id="dashboard-meetings">추천 회의시간</h2>
      {confirmedTeams.length ? (
        <>
          <p className="course-page__note">팀원 시간표로 계산한 추천 회의시간입니다.</p>
          <ul className="dashboard-list" role="list">
            {confirmedTeams.map(({ team, project }) => {
              const slots = getRecommendedSlots(team, project.min_meeting_minutes);
              const path = '/projects/' + project.id + '/teams';
              return (
                <li key={team.id}>
                  <p>{project.course_name} · {team.number}팀</p>
                  <Link className="dashboard-list__title" to={path}>{project.title}</Link>
                  {slots?.length ? (
                    <ul className="dashboard-meeting-slots" role="list">
                      {slots.map(({ day, start, end, minutes }) => (
                        <li key={day + start + end}>
                          <Link to={path} aria-label={project.title + ' · ' + dayLabels[day] + ' ' + start + '–' + end}>
                            {dayLabels[day]} {start}–{end}
                          </Link>
                          <span>{minutes}분 가능</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState message="추천 가능한 회의시간이 없습니다." />
                  )}
                </li>
              );
            })}
          </ul>
          <Link className="button button--secondary dashboard-panel__action" to="/teams">내 팀 보기</Link>
        </>
      ) : (
        <EmptyState message="아직 확정된 팀 매칭 결과가 없습니다.">
          <p>팀 매칭이 완료되면 추천 회의시간을 확인할 수 있습니다.</p>
        </EmptyState>
      )}
    </section>
  );
}

export default function DashboardSummary({ sections, projects }) {
  const participatingProjects = projects.filter(({ isParticipating }) => isParticipating);
  const confirmedTeams = participatingProjects.flatMap((project) => project.myTeams.map((team) => ({ team, project })));

  return (
    <div className="dashboard-summary">
      <CourseSummary sections={sections} />
      <ProjectSummary projects={participatingProjects} />
      <MeetingSummary confirmedTeams={confirmedTeams} />
    </div>
  );
}
