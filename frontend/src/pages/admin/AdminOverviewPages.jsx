import { Link } from 'react-router';
import { AdminCourseCards, AdminPageHeading, AdminProjectList, AdminSummary } from '../../components/admin/AdminPanels';
import { summarizeManagedCourses } from '../../mocks/adminCourseService';
import { useManagedMockCourses } from '../../mocks/useManagedMockCourses';

export function AdminDashboardPage() {
  const { courses } = useManagedMockCourses();
  const { pending, memberships, ongoing } = summarizeManagedCourses(courses);

  return (
    <div className="course-page">
      <AdminPageHeading title="관리자 대시보드" description="관리 중인 수업과 팀플 운영 현황을 확인하세요.">
        <Link className="button" to="/admin/courses/new">수업 개설</Link>
      </AdminPageHeading>
      <AdminSummary label="관리 현황" items={[
        ['관리 중인 수업', courses.length, '개'],
        ['수업별 참여 인원 합계', memberships, '명'],
        ['진행 중인 팀플', ongoing, '개'],
        ['관리자 확정 대기', pending.length, '건'],
      ]} />
      <p className="registration-intro">참여 인원은 분반별 합계입니다. 여러 분반에 참여한 학생은 분반마다 집계됩니다. 진행 중인 팀플은 최종 확정 전 팀플입니다.</p>
      <section className="card course-page__panel admin-stack" aria-labelledby="admin-quick-actions">
        <h2 id="admin-quick-actions">빠른 작업</h2>
        <div className="course-page__heading">
          <Link className="button button--secondary" to="/admin/courses/new">수업 개설</Link>
          <Link className="button button--secondary" to="/admin/projects?task=create">팀플 생성</Link>
          <Link className="button button--secondary" to="/admin/students">수강생 관리</Link>
        </div>
      </section>
      <section className="card course-page__panel admin-stack" aria-labelledby="admin-managed-courses">
        <h2 id="admin-managed-courses">관리 중인 수업</h2>
        <AdminCourseCards courses={courses} />
      </section>
      <section className="card course-page__panel" aria-labelledby="admin-pending-matching">
        <h2 id="admin-pending-matching">확정이 필요한 매칭</h2>
        <AdminProjectList items={pending} action="결과 확인" suffix="/results" emptyMessage="확정 대기 중인 매칭이 없습니다." />
      </section>
    </div>
  );
}

export function AdminCourseListPage({ mode = 'manage' }) {
  const { courses } = useManagedMockCourses();
  const configuration = {
    manage: ['내 수업 관리', '개설하거나 관리 중인 수업을 확인하고 운영하세요.', '', '수업 관리'],
    students: ['수강생 관리', '수강생을 확인할 수업·분반을 선택하세요.', '/students', '수강생 보기'],
    projects: ['팀플 관리', '팀플을 관리할 수업·분반을 선택하세요.', '/projects', '팀플 보기'],
    create: ['팀플 생성', '팀플을 생성할 수업·분반을 선택하세요.', '/projects/new', '이 수업에 팀플 생성'],
  };
  const [title, description, nextPath, button] = configuration[mode];
  return (
    <div className="course-page">
      <AdminPageHeading title={title} description={description}>
        {mode === 'manage' && <Link className="button" to="/admin/courses/new">수업 개설</Link>}
      </AdminPageHeading>
      <AdminCourseCards courses={courses} nextPath={nextPath} button={button} />
    </div>
  );
}

export function AdminMatchingIndexPage() {
  const { courses } = useManagedMockCourses();
  const { projectEntries } = summarizeManagedCourses(courses);
  return (
    <div className="course-page">
      <AdminPageHeading title="팀 매칭" description="관리 중인 팀플을 선택하세요." />
      <section className="card course-page__panel">
        <AdminProjectList
          items={projectEntries}
          action="매칭 설정"
          suffix="/matching"
          emptyMessage="관리 중인 팀플이 없습니다."
        />
      </section>
    </div>
  );
}
