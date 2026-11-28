import { useState } from 'react';
import EmptyState from './EmptyState';
import ProjectCard from './ProjectCard';

const filters = [
  { id: 'all', label: '전체' },
  { id: 'recruit', label: '모집형' },
  { id: 'auto', label: '자동형' },
  { id: 'confirmed', label: '매칭 완료' },
];

export default function CourseProjectList({ projects }) {
  const [filter, setFilter] = useState('all');
  const visibleProjects = projects.filter((project) => {
    if (filter === 'all') return true;
    if (filter === 'confirmed') return project.isConfirmed;
    return project.matching_type === filter;
  });

  return (
    <section className="card course-page__panel course-projects" aria-labelledby="course-projects-title">
      <h2 id="course-projects-title">수업별 팀플</h2>
      {projects.length ? (
        <>
          <div className="course-page__heading" role="group" aria-label="팀플 필터">
            {filters.map(({ id, label }) => (
              <button
                className={filter === id ? 'button' : 'button button--secondary'}
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {visibleProjects.length ? (
            <ul className="course-projects__grid" role="list">
              {visibleProjects.map((project) => <ProjectCard key={project.id} project={project} />)}
            </ul>
          ) : (
            <EmptyState message="선택한 조건에 해당하는 팀플이 없습니다." />
          )}
        </>
      ) : (
        <EmptyState message="아직 등록된 팀플이 없습니다.">
          <p>교수자 또는 관리자가 팀플을 등록하면 이곳에서 확인할 수 있습니다.</p>
        </EmptyState>
      )}
    </section>
  );
}
