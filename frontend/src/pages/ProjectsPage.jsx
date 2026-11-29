import { Link } from 'react-router';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import { getSectionProjects } from '../mocks/courseProjectService';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { useMockProjectData } from '../mocks/MockProjectParticipationProvider';

export default function ProjectsPage() {
  const { joinedSections } = useMockCourseMembership();
  const { projects: catalog } = useMockProjectData();
  const projects = joinedSections.flatMap(({ id }) => getSectionProjects(id, catalog));

  return (
    <PageFrame title="팀플 목록">
      {projects.length ? (
        <ul className="project-links">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={String(project.id)}>{project.title}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState message="참여 중인 수업에 등록된 팀플이 없습니다." />
      )}
    </PageFrame>
  );
}
