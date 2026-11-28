import { Link, Outlet, useOutletContext, useParams, useSearchParams } from 'react-router';
import { AdminAccessMessage, AdminPageHeading, AdminProjectFacts, AdminProjectList, coursePath, projectPath } from '../../components/admin/AdminPanels';
import { ProjectStatusBadge, ProjectTypeBadge } from '../../components/ProjectBadges';
import { ProjectDeadline } from '../../components/ProjectCard';
import { describeSection } from '../../timetable/timetableManagement';
import { AdminCourseListPage } from './AdminOverviewPages';

export function AdminProjectIndexPage() {
  const [params] = useSearchParams();
  return <AdminCourseListPage mode={params.get('task') === 'create' ? 'create' : 'projects'} />;
}

export function AdminProjectListPage() {
  const { course: { section, projects } } = useOutletContext();
  const path = coursePath(section.id);
  return (
    <div className="course-page">
      <AdminPageHeading title="팀플 관리" description={describeSection(section)}>
        <div className="course-page__heading">
          <Link className="button button--secondary" to={path}>수업 관리로 돌아가기</Link>
          <Link className="button" to={path + '/projects/new'}>팀플 생성</Link>
        </div>
      </AdminPageHeading>
      <section className="card course-page__panel">
        <h2>수업별 팀플</h2>
        <AdminProjectList items={projects.map((project) => ({ section, project }))} showMatchingLink />
      </section>
    </div>
  );
}

export function AdminProjectGuard() {
  const { projectId } = useParams();
  const { course: { section, projects, students } } = useOutletContext();
  const project = projects.find(({ id }) => String(id) === projectId);
  if (!project) {
    return (
      <AdminAccessMessage title="팀플을 열 수 없습니다" to={coursePath(section.id) + '/projects'} backLabel="팀플 관리">
        이 분반에서 관리할 수 있는 팀플을 선택해 주세요.
      </AdminAccessMessage>
    );
  }
  return <Outlet key={projectId} context={{ section, project, students }} />;
}

export function AdminProjectDetailPage() {
  const { section, project } = useOutletContext();
  const path = projectPath(section.id, project.id);
  return (
    <div className="course-page">
      <header className="card course-detail-header">
        <Link className="button button--secondary course-detail-header__back" to={coursePath(section.id) + '/projects'}>팀플 관리로 돌아가기</Link>
        <p className="registration-intro">{describeSection(section)}</p>
        <h1>{project.title}</h1>
        <div className="course-page__heading">
          <ProjectTypeBadge type={project.matching_type} /><ProjectStatusBadge project={project} />
        </div>
      </header>
      <section className="card course-page__panel admin-stack">
        <h2>팀플 운영 정보</h2>
        <AdminProjectFacts project={project} />
        <dl className="course-section-info">
          <div><dt>최소 회의시간</dt><dd>{project.min_meeting_minutes}분</dd></div>
          {project.deadline && <div><dt>신청 마감</dt><dd><ProjectDeadline value={project.deadline} /></dd></div>}
        </dl>
        <div className="course-page__heading">
          <Link className="button button--secondary" to={path + '/matching'}>매칭 설정</Link>
          <Link className="button button--secondary" to={path + '/results'}>매칭 결과 확인</Link>
        </div>
      </section>
    </div>
  );
}

