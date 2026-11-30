import { useState } from 'react';
import { Link, Outlet, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router';
import { AdminAccessMessage, AdminPageHeading, AdminProjectFacts, AdminProjectList, coursePath, projectPath } from '../../components/admin/AdminPanels';
import { ProjectStatusBadge, ProjectTypeBadge } from '../../components/ProjectBadges';
import { ProjectDeadline } from '../../components/ProjectCard';
import { ContributionPanel } from '../../components/PeerReviews';
import ReviewDialog from '../../components/ReviewDialog';
import { useMockProjectData } from '../../mocks/MockProjectParticipationProvider';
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
      <ProjectManagePanel section={section} project={project} />
      {project.status === 'confirmed' && <ContributionPanel projectId={project.id} />}
    </div>
  );
}

// 서버 시간(UTC)을 한국 시간 입력값(YYYY-MM-DDTHH:mm)으로
const toKstInput = (iso) => (iso ? new Date(Date.parse(iso) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16) : '');

function ProjectManagePanel({ section, project }) {
  const { updateProject, deleteProject, setRecruitment } = useMockProjectData();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const editable = project.status === 'open';

  async function save(event) {
    event.preventDefault();
    const result = await updateProject(project.id, Object.fromEntries(new FormData(event.currentTarget)));
    if (result.error) setError(result.error);
    else setEditing(false);
  }

  async function toggleRecruitment(open) {
    const message = open ? '모집을 다시 열까요? 학생들이 다시 신청할 수 있습니다.' : '모집을 마감할까요? 더 이상 신청을 받지 않습니다.';
    if (!window.confirm(message)) return;
    const response = await setRecruitment(project.id, open);
    if (!response.success) window.alert(response.error.message);
  }

  async function remove() {
    if (!window.confirm(project.title + ' 팀플을 삭제할까요? 신청·매칭·확정 팀 기록이 모두 지워지며 되돌릴 수 없습니다.')) return;
    const response = await deleteProject(project.id);
    if (response.success) navigate(coursePath(section.id) + '/projects', { replace: true });
    else window.alert(response.error.message);
  }

  return (
    <section className="card course-page__panel admin-stack">
      <h2>팀플 관리</h2>
      <p className="registration-intro">
        {editable ? '매칭을 시작하기 전까지 제목·팀 인원·최소 회의시간·신청 마감을 바꿀 수 있습니다.' : '매칭을 시작한 뒤에는 조건을 바꿀 수 없습니다. 확정을 되돌리려면 매칭 결과에서 재편성하세요.'}
      </p>
      <div className="course-page__heading">
        {editable && <button className="button button--secondary" type="button" onClick={() => { setError(''); setEditing(true); }}>팀플 수정</button>}
        {project.matching_type === 'recruit' && project.status === 'open' && (
          <button className="button button--secondary" type="button" onClick={() => toggleRecruitment(false)}>모집 마감</button>
        )}
        {project.matching_type === 'recruit' && project.status === 'closed' && !project.isConfirmed && (
          <button className="button button--secondary" type="button" onClick={() => toggleRecruitment(true)}>모집 다시 열기</button>
        )}
        <button className="button button--secondary admin-danger" type="button" onClick={remove}>팀플 삭제</button>
      </div>
      {editing && (
        <ReviewDialog title="팀플 수정" onClose={() => setEditing(false)}>
          <form className="course-form" onSubmit={save}>
            <label>팀플 제목<input name="title" defaultValue={project.title} required maxLength={100} /></label>
            <label>최대 팀 인원 (2~20명)<input name="team_size" type="number" min={2} max={20} defaultValue={project.team_size} required /></label>
            <label>최소 회의시간 (30~240분)<input name="min_meeting_minutes" type="number" min={30} max={240} defaultValue={project.min_meeting_minutes} required /></label>
            {project.matching_type === 'recruit' && (
              <label>신청 마감 (한국 시간, 선택)<input name="deadline" type="datetime-local" defaultValue={toKstInput(project.deadline)} /></label>
            )}
            {error && <p className="registration-error" role="alert">{error}</p>}
            <div className="review-actions">
              <button className="button button--secondary" type="button" onClick={() => setEditing(false)}>취소</button>
              <button className="button" type="submit">저장</button>
            </div>
          </form>
        </ReviewDialog>
      )}
    </section>
  );
}

