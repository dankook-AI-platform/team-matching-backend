import { useState } from 'react';
import { Link, Outlet, useOutletContext, useParams } from 'react-router';
import { AdminAccessMessage, AdminPageHeading, AdminSummary, InviteCodePanel, coursePath } from '../../components/admin/AdminPanels';
import CourseSectionInfo from '../../components/CourseSectionInfo';
import EmptyState from '../../components/EmptyState';
import { useManagedMockCourses } from '../../mocks/useManagedMockCourses';
import { describeSection } from '../../timetable/timetableManagement';

export function AdminSectionGuard() {
  const { sectionId } = useParams();
  const { courses, createProject } = useManagedMockCourses();
  const course = courses.find(({ section }) => section.id === sectionId);
  if (!course) return <AdminAccessMessage />;
  return <Outlet key={sectionId} context={{ course, createProject }} />;
}

export function AdminCourseDetailPage() {
  const { course } = useOutletContext();
  const { section, students, timetableCount, consentCount, projects, inviteCode } = course;
  const path = coursePath(section.id);

  return (
    <div className="course-page">
      <header className="card course-detail-header">
        <Link className="button button--secondary course-detail-header__back" to="/admin/courses">내 수업 관리</Link>
        <h1>{section.course_name}</h1>
        <CourseSectionInfo section={section} showName={false} showDetails />
        {section.description && <p className="registration-intro admin-description">{section.description}</p>}
      </header>
      <AdminSummary label="수업 운영 현황" items={[
        ['참여 학생', students.length, '명'],
        ['시간표 등록 학생', timetableCount, '명'],
        ['시간표 공유 동의 학생', consentCount, '명'],
        ['등록 팀플', projects.length, '개'],
      ]} />
      <InviteCodePanel key={section.id} code={inviteCode} />
      <div className="course-page__heading">
        <Link className="button button--secondary" to={path + '/students'}>수강생 관리</Link>
        <Link className="button button--secondary" to={path + '/projects'}>팀플 관리</Link>
        <Link className="button" to={path + '/projects/new'}>팀플 생성</Link>
      </div>
    </div>
  );
}

const studentFilters = [
  ['all', '전체 학생', () => true],
  ['registered', '시간표 등록', ({ hasTimetable }) => hasTimetable],
  ['missing', '시간표 미등록', ({ hasTimetable }) => !hasTimetable],
  ['consent', '공유 동의', ({ shareConsent }) => shareConsent],
  ['no-consent', '공유 미동의', ({ shareConsent }) => !shareConsent],
];

export function AdminStudentsPage() {
  const { course } = useOutletContext();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const { section, students, timetableCount, consentCount, eligibleCount } = course;
  const matchesFilter = studentFilters.find(([value]) => value === filter)[2];
  const visible = students.filter((student) =>
    matchesFilter(student) && student.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="course-page">
      <AdminPageHeading title="수강생 관리" description={describeSection(section)}>
        <Link className="button button--secondary" to={coursePath(section.id)}>수업 관리로 돌아가기</Link>
      </AdminPageHeading>
      <AdminSummary label="수강생 현황" items={[
        ['참여 학생', students.length, '명'],
        ['시간표 등록', timetableCount, '명'],
        ['시간표 미등록', students.length - timetableCount, '명'],
        ['공유 동의', consentCount, '명'],
        ['자동형 매칭 조건 충족', eligibleCount, '명'],
      ]} />
      <section className="card course-page__panel admin-stack" aria-labelledby="admin-student-list">
        <h2 id="admin-student-list">수강생 목록</h2>
        <p className="registration-intro">시연용 참여 정보입니다. 자동형 조건 충족 인원은 해당 과목을 등록하고 공유에 동의한 학생을 집계합니다.</p>
        {students.length ? (
          <>
            <div className="course-page__heading admin-controls">
              <label>학생 이름 <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
              <label>등록 상태 <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                {studentFilters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
            </div>
            {visible.length ? (
              <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="수강생 목록 표">
                <table className="admin-table">
                  <thead>
                    <tr><th scope="col">학생 이름</th><th scope="col">참여 상태</th><th scope="col">시간표</th><th scope="col">공유 동의</th><th scope="col">자동형 조건</th></tr>
                  </thead>
                  <tbody>
                    {visible.map(({ id, name, hasTimetable, shareConsent, eligible }) => (
                      <tr key={id}>
                        <th scope="row">{name}</th>
                        <td><span className="course-status-badge">참여 완료</span></td>
                        <td>{hasTimetable ? '등록' : '미등록'}</td>
                        <td>{shareConsent ? '동의' : '미동의'}</td>
                        <td>{eligible ? '충족' : '미충족'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState message="검색·필터 조건에 해당하는 학생이 없습니다." />}
          </>
        ) : <EmptyState message="아직 참여한 학생이 없습니다." />}
      </section>
    </div>
  );
}
