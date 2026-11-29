import { useState } from 'react';
import { Link } from 'react-router';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import ProjectCard from '../components/ProjectCard';
import { useMockCourseProjects } from '../mocks/MockProjectParticipationProvider';
import { getMyProjectStage } from '../projects/projectStatus';
import { describeSection } from '../timetable/timetableManagement';

const filters = [
  { id: 'all', label: '전체', summary: '전체 내 팀플' },
  { id: 'waiting', label: '매칭 대기' },
  { id: 'running', label: '매칭 진행 중' },
  { id: 'review', label: '관리자 확정 대기' },
  { id: 'assigned', label: '팀 배정 완료' },
];

export default function MyProjectsPage() {
  const { projects, joinedSections } = useMockCourseProjects();
  const [stage, setStage] = useState('all');
  const [sectionId, setSectionId] = useState('');
  const mine = projects.filter(({ isParticipating }) => isParticipating);
  const stages = new Map(mine.map((project) => [project.id, getMyProjectStage(project)]));
  const visibleProjects = mine.filter((project) => (
    (stage === 'all' || stages.get(project.id) === stage)
    && (!sectionId || project.section_id === sectionId)
  ));

  return (
    <div className="course-page">
      <PageFrame title="내 팀플">
        <p className="registration-intro">참여한 팀플과 매칭 진행 상황을 확인하세요.</p>
      </PageFrame>
      <dl className="course-project-summary my-projects-summary" aria-label="내 팀플 요약">
        {filters.map(({ id, label, summary }) => (
          <div className="card" key={id}>
            <dt>{summary ?? label}</dt>
            <dd>{id === 'all' ? mine.length : mine.filter((project) => stages.get(project.id) === id).length}개</dd>
          </div>
        ))}
      </dl>
      <section className="card course-page__panel course-projects" aria-labelledby="my-projects-title">
        <h2 id="my-projects-title">팀플 목록</h2>
        {mine.length ? (
          <>
            <div className="course-page__heading" role="group" aria-label="매칭 상태 필터">
              {filters.map(({ id, label }) => (
                <button
                  key={id}
                  className={id === stage ? 'button' : 'button button--secondary'}
                  aria-pressed={id === stage}
                  onClick={() => setStage(id)}
                  type="button"
                >{label}</button>
              ))}
            </div>
            <label className="my-projects-course-filter">
              수업·분반
              <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
                <option value="">모든 수업</option>
                {joinedSections.map((section) => <option key={section.id} value={section.id}>{describeSection(section)}</option>)}
              </select>
            </label>
            {visibleProjects.length ? (
              <ul className="course-projects__grid" role="list">
                {visibleProjects.map((project) => <ProjectCard key={project.id} project={project} personal />)}
              </ul>
            ) : (
              <EmptyState message="선택한 조건에 해당하는 팀플이 없습니다." />
            )}
          </>
        ) : (
          <EmptyState message="아직 참여 중인 팀플이 없습니다.">
            <p>참여한 수업에서 진행 중인 팀플을 확인해 보세요.</p>
            <Link className="button button--secondary dashboard-panel__action" to="/courses">내 수업</Link>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
