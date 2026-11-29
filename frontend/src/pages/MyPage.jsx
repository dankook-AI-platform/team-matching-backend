import { CircleUserRound, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useMockAuth, useMockLogout } from '../app/MockAuthProvider';
import PageFrame from '../components/PageFrame';
import SharingConsentDialog from '../components/SharingConsentDialog';
import { summarizeManagedCourses } from '../mocks/adminCourseService';
import { canOpenMockCourse } from '../mocks/auth';
import { useMockCourseProjects } from '../mocks/MockProjectParticipationProvider';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { useManagedMockCourses } from '../mocks/useManagedMockCourses';

function ProfileSummary({ user, managesCourses }) {
  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="profile-info">
      <h2 id="profile-info">기본 정보</h2>
      <div className="profile-heading">
        <CircleUserRound size={44} aria-hidden="true" />
        <div>
          <strong>{user.name}</strong>
          <p className="course-page__note">{managesCourses ? '수업 관리 권한' : '학생'}</p>
        </div>
      </div>
      <dl className="course-section-info">
        <div><dt>이름</dt><dd>{user.name}</dd></div>
        <div><dt>로그인 이메일</dt><dd>{user.email}</dd></div>
        <div><dt>프로필 수정</dt><dd>조회 전용</dd></div>
      </dl>
    </section>
  );
}

function ActivityCards({ title, items }) {
  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="account-activity">
      <h2 id="account-activity">{title}</h2>
      <ul className="course-project-summary account-activity" role="list">
        {items.map(([label, value, path]) => (
          <li key={label}>
            <Link className="card account-activity__link" to={path}>
              <span>{label}</span>
              <strong>{value}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StudentActivity({ timetable }) {
  const { joinedSections, projects } = useMockCourseProjects();
  const myProjects = projects.filter(({ isParticipating }) => isParticipating);
  const assignedCount = myProjects.reduce((sum, project) => sum + project.myTeams.length, 0);
  const entryCount = timetable.entries.length;
  return <ActivityCards title="학생 활동 현황" items={[
    ['내 시간표', entryCount ? '등록 완료' : '미등록', '/timetable'],
    ['등록한 수업 시간 블록', entryCount + '개', '/timetable'],
    ['참여 중인 수업', joinedSections.length + '개', '/courses'],
    ['내 팀플', myProjects.length + '개', '/my-projects'],
    ['배정된 팀', assignedCount + '팀', '/teams'],
  ]} />;
}

function AdminActivity() {
  const { courses } = useManagedMockCourses();
  const { projectEntries, pending, memberships, confirmed } = summarizeManagedCourses(courses);
  return <ActivityCards title="관리 활동 현황" items={[
    ['관리 중인 수업', courses.length + '개', '/admin/courses'],
    ['분반별 참여 인원 합계', memberships + '명', '/admin/students'],
    ['관리 중인 팀플', projectEntries.length + '개', '/admin/projects'],
    ['매칭 확정 대기', pending.length + '건', '/admin/results'],
    ['확정된 매칭', confirmed + '건', '/admin/results'],
  ]} />;
}

function SharingConsentPanel({ consented }) {
  const [open, setOpen] = useState(false);
  const panel = useRef(null);
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === '#sharing-consent') {
      panel.current.scrollIntoView({ block: 'start' });
      panel.current.focus({ preventScroll: true });
    }
  }, [hash]);

  return (
    <section className="card course-page__panel admin-stack" id="sharing-consent" ref={panel} tabIndex={-1} aria-labelledby="sharing-consent-title">
      <div className="course-page__heading">
        <h2 id="sharing-consent-title">시간표 공유 동의</h2>
        <span className={consented ? 'course-status-badge' : 'project-badge'} role="status">{consented ? '동의' : '미동의'}</span>
      </div>
      <p className="registration-intro">계정 단위로 적용됩니다. 동의하면 시간표에 등록한 과목의 자동형 매칭 대상에 포함될 수 있습니다.</p>
      <p className="registration-intro">팀원에게는 확정된 본인 팀의 구성, 공통 가용시간, 추천 회의시간이 표시됩니다. 동의 철회는 이후 매칭에 적용됩니다.</p>
      <div><button className="button button--secondary" type="button" onClick={() => setOpen(true)}>시간표 공유 설정</button></div>
      {open && <SharingConsentDialog onClose={() => setOpen(false)} />}
    </section>
  );
}

// 교수자: 운영자에게 받은 인증 코드를 넣으면 이 계정이 수업을 여는 관리자 계정이 된다 (배포 설정 변경 없이)
function ProfessorCodePanel() {
  const { becomeProfessor } = useMockAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('professorCode');
    const response = await becomeProfessor(code);
    if (response.success) navigate('/admin', { replace: true });
    else setError(response.error.message);
  }

  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="professor-code-title">
      <h2 id="professor-code-title">교수자 인증</h2>
      <p className="registration-intro">수업을 개설하려는 교수·조교는 운영자에게 받은 교수자 인증 코드를 입력하세요.</p>
      <form className="invite-code-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="professor-code">교수자 인증 코드</label>
        <input id="professor-code" name="professorCode" autoComplete="off" required maxLength={100} placeholder="교수자 인증 코드" />
        <button className="button" type="submit">인증</button>
      </form>
      {error && <p className="registration-error" role="alert">{error}</p>}
    </section>
  );
}

export default function MyPage() {
  const { user } = useMockAuth();
  const logout = useMockLogout();
  const { timetable } = useMockTimetable();
  const managesCourses = canOpenMockCourse(user);

  return (
    <div className="course-page">
      <PageFrame title="마이페이지">
        <p className="registration-intro">내 계정 정보와 서비스 이용 설정을 관리하세요.</p>
      </PageFrame>
      <ProfileSummary user={user} managesCourses={managesCourses} />
      {managesCourses ? <AdminActivity /> : <StudentActivity timetable={timetable} />}
      <SharingConsentPanel consented={timetable.share_consent} />
      {!managesCourses && <ProfessorCodePanel />}
      <div>
        <button className="button button--secondary mypage-logout" type="button" onClick={logout}>
          <LogOut size={17} aria-hidden="true" /> 로그아웃
        </button>
      </div>
    </div>
  );
}
