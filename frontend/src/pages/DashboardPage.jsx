import { Link } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import useNotifications from '../app/useNotifications';
import DashboardSummary from '../components/DashboardSummary';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import WeeklyTimetable from '../components/WeeklyTimetable';
import { getTimetableRange } from '../components/timetableLayout';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { useMockPersonalSchedules } from '../mocks/MockPersonalScheduleProvider';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { useMockCourseProjects } from '../mocks/MockProjectParticipationProvider';
import { getStudentDashboard } from '../mocks/studentDashboard';
import { createParticipationLookup, getCourseDestination } from '../timetable/timetableManagement';

// 읽지 않은 팀 배정 알림이 있으면 대시보드 맨 위에 크게 알린다
function TeamAssignedBanner() {
  const { items } = useNotifications();
  const fresh = items.filter(({ kind, unread }) => kind === 'team' && unread);
  if (!fresh.length) return null;
  return (
    <section className="card dashboard-banner" role="status">
      <strong>새 팀이 배정되었어요 🎉</strong>
      {fresh.map(({ link, message }) => <Link key={link} to={link}>{message}</Link>)}
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useMockAuth();
  const { timetable } = useMockTimetable();
  const { busyIntervals } = useMockPersonalSchedules();
  const membership = useMockCourseMembership();
  const data = getStudentDashboard(user);
  const { projects } = useMockCourseProjects();
  const { entries } = timetable;
  const hasTimetable = entries.length > 0;
  const getParticipation = createParticipationLookup(membership);

  return (
    <div className="dashboard">
      <PageFrame title="대시보드">
        <div className="dashboard-welcome">
          <div>
            <p className="dashboard-welcome__greeting">{user.name}님, 환영합니다.</p>
            <p>시간표를 등록하고 초대 코드로 수업에 참여해 팀플을 확인하세요.</p>
            {data.isDemo && <p className="dashboard-welcome__demo">시연용 데이터를 보고 있습니다.</p>}
          </div>
          <Link className="button" to="/timetable/upload">시간표 등록</Link>
        </div>
      </PageFrame>
      <TeamAssignedBanner />
      <div className="dashboard-columns">
        <section className="card dashboard-panel" aria-labelledby="dashboard-timetable">
          <div className="dashboard-panel__header">
            <h2 id="dashboard-timetable">나의 주간 시간표</h2>
            {hasTimetable && (
              <div className="dashboard-panel__controls">
                <Link className="button button--secondary" to="/timetable">시간표 관리</Link>
                <Link className="button" to="/timetable/upload">시간표 등록</Link>
              </div>
            )}
          </div>
          {!hasTimetable && (
            <EmptyState message="아직 등록된 시간표가 없습니다.">
              <p>수업이 담긴 시간표 이미지로 시간표 등록을 시작하세요.</p>
              <Link className="button button--secondary dashboard-panel__action" to="/timetable/upload">시간표 등록</Link>
            </EmptyState>
          )}
          {(hasTimetable || busyIntervals.length > 0) && (
            <WeeklyTimetable
              entries={entries}
              busyIntervals={busyIntervals}
              getEntryDestination={(entry) => getCourseDestination(entry, getParticipation(entry))}
              getBusyIntervalDestination={() => ({ to: '/busy-intervals' })}
              range={getTimetableRange([...entries, ...busyIntervals])}
            />
          )}
        </section>
        <DashboardSummary
          sections={membership.joinedSections}
          projects={projects}
        />
      </div>
    </div>
  );
}
