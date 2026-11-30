import { CircleUserRound, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import { ProjectTypeBadge } from '../components/ProjectBadges';
import { PeerReviewPanel } from '../components/PeerReviews';
import { CommonAvailabilityTimetable, RecommendedMeetingList } from '../components/TeamAvailability';
import { formatDuration } from '../components/timetableLayout';
import { useMockCourseProjects, useMockProjectData } from '../mocks/MockProjectParticipationProvider';
import { downloadMeetingIcs } from '../timetable/meetingCalendar';
import { dayLabels, toMinutes } from '../components/timetableLayout';
import { getMyTeamSelection, getMyTeamStatus, getRecommendedSlots } from '../mocks/teamService';
import { describeSection } from '../timetable/timetableManagement';

const teamStatuses = {
  assigned: ['팀 배정 완료'],
  'not-started': ['매칭 미실행', '관리자가 매칭을 시작하면 진행 상태를 확인할 수 있습니다.'],
  queued: ['매칭 대기', '매칭 작업이 시작되기를 기다리고 있습니다.'],
  running: ['매칭 진행 중', '팀 편성이 진행 중입니다. 결과는 관리자 확정 후 확인할 수 있습니다.'],
  review: ['관리자 확정 대기', '팀 편성이 완료되었습니다. 관리자가 확정하면 내 팀 정보를 확인할 수 있습니다.'],
  failed: ['매칭 작업 실패', '매칭이 완료되지 않았습니다. 이후 진행 상황은 수업 담당자의 안내를 확인해 주세요.'],
  excluded: ['매칭 대상 제외', '이번 매칭의 대상에 포함되지 않았습니다.'],
  unassigned: ['미배정', '매칭 대상에 포함되었으나 확정된 배정 팀이 없습니다.'],
};

function TeamProjectSelector({ options, project }) {
  const navigate = useNavigate();
  return (
    <label className="my-projects-course-filter team-project-filter">
      팀플 선택
      <select value={project.id} onChange={(event) => navigate('/projects/' + event.target.value + '/teams')}>
        {options.map((option) => {
          const label = teamStatuses[getMyTeamStatus(option)][0];
          const number = option.myTeams.length ? ' · ' + option.myTeams[0].number + '팀' : '';
          return (
            <option key={option.id} value={option.id}>
              {describeSection(option.section)} · {option.title}{number} · {label}
            </option>
          );
        })}
      </select>
    </label>
  );
}

function TeamAssignmentStatus({ project }) {
  const status = getMyTeamStatus(project);
  const [label, message] = teamStatuses[status];
  const beforeAutoSelection = project.auto && !project.runStatus;
  const prompt = beforeAutoSelection
    ? '자동형 매칭에 참여하려면 해당 과목을 시간표에 등록하고 시간표 공유에 동의해 주세요.'
    : !project.auto && !project.runStatus
      ? '모집형 매칭은 이 팀플에 참여를 신청한 학생을 대상으로 합니다.'
      : message;

  return (
    <section className="card course-page__panel admin-stack">
      <div className="course-page__heading">
        <h2>{project.title}</h2>
        <span className={'project-badge project-badge--' + (status === 'failed' ? 'danger' : 'pending')}>{label}</span>
      </div>
      <p className="registration-intro">{describeSection(project.section)}</p>
      <p className="registration-intro">{status === 'excluded' ? prompt : message}</p>
      <div className="course-page__heading">
        <Link className="button button--secondary" to={'/projects/' + project.id}>팀플 상세</Link>
        <Link className="button button--secondary" to="/my-projects">내 팀플 확인</Link>
        {status === 'excluded' && project.auto && (
          <>
            {!project.auto.hasCourse && <Link className="button button--secondary" to={project.auto.hasTimetable ? '/timetable' : '/timetable/upload'}>시간표 {project.auto.hasTimetable ? '확인' : '등록'}</Link>}
            {!project.auto.shareConsent && <Link className="button button--secondary" to="/mypage#sharing-consent">시간표 공유 동의 확인</Link>}
          </>
        )}
      </div>
    </section>
  );
}

function AssignedTeam({ team, project, userId }) {
  const slots = getRecommendedSlots(team, project.min_meeting_minutes);
  return (
    <>
      <section className="card course-page__panel admin-stack" aria-labelledby="team-summary">
        <div className="course-page__heading">
          <h2 id="team-summary">{project.title} · {team.number}팀</h2>
          <ProjectTypeBadge type={project.matching_type} />
          <span className="course-status-badge">관리자 확정 완료</span>
        </div>
        <dl className="course-section-info">
          <div><dt>수업·분반</dt><dd>{describeSection(project.section)}</dd></div>
          <div><dt>팀원 수</dt><dd>{team.members.length}명</dd></div>
          <div><dt>주간 공통 가용시간</dt><dd>{team.weekly_common_minutes == null ? '데이터 없음' : formatDuration(team.weekly_common_minutes)}</dd></div>
          <div><dt>최소 연속 회의시간</dt><dd>{project.min_meeting_minutes}분</dd></div>
        </dl>
      </section>
      <section className="card course-page__panel admin-stack" aria-labelledby="my-team-members">
        <h2 id="my-team-members">팀원</h2>
        <ul className="team-members" role="list">
          {team.members.map(({ user_id, display_name, email }) => (
            <li key={user_id}>
              <CircleUserRound size={26} aria-hidden="true" />
              <span className="team-member__text">
                <span>{display_name}</span>
                {email && <a className="team-member__email" href={'mailto:' + email}>{email}</a>}
              </span>
              {userId === user_id && <span className="course-status-badge">나</span>}
            </li>
          ))}
        </ul>
        <TeamContact members={team.members} userId={userId} />
      </section>
      <PeerReviewPanel team={team} userId={userId} />
      <div className="team-availability-grid">
        <section className="card course-page__panel admin-stack" aria-labelledby="team-common-time">
          <h2 id="team-common-time">팀 공통 가용시간</h2>
          <p className="registration-intro">팀원 공통 가능 시간 · 월~금 09:00~21:00 · 30분 단위</p>
          <CommonAvailabilityTimetable team={team} slots={slots} />
        </section>
        <section className="card course-page__panel admin-stack" aria-labelledby="team-meeting-slots">
          <h2 id="team-meeting-slots">추천 회의시간</h2>
          <p className="registration-intro">팀원 모두가 가능한 후보 시간입니다. 회의 일정은 팀원들과 정해 주세요.</p>
          <MeetingPlanner team={team} slots={slots} project={project} userId={userId} />
          {/* 후보가 있으면 위 투표 목록이 같은 시간을 보여 주므로, 후보가 없을 때의 안내만 남긴다 */}
          {!slots?.length && <RecommendedMeetingList team={team} slots={slots} projectTitle={project.title} />}
        </section>
      </div>
    </>
  );
}

const slotKey = ({ day, start, end }) => day + '-' + start + '-' + end;
const toClock = (minutes) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');

// 추천 후보마다 '좋아요' 투표, 팀원 누구나 정기 회의 시간을 확정, 확정되면 캘린더 파일(.ics)로 내려받기
function MeetingPlanner({ team, slots, project, userId }) {
  const { voteMeeting, chooseMeeting } = useMockProjectData();
  const [busy, setBusy] = useState(false);
  if (!slots?.length) return null;
  const myVotes = Object.entries(team.votes ?? {}).filter(([, users]) => users.includes(userId)).map(([key]) => key);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    const response = await action();
    setBusy(false);
    if (!response.success) window.alert(response.error.message);
  }

  const toggle = (key) => run(() => voteMeeting(team.id, myVotes.includes(key) ? myVotes.filter((k) => k !== key) : [...myVotes, key]));
  // 후보 구간 앞에서부터 최소 회의시간만큼을 정기 회의로 정한다
  const choose = (slot) => run(() => chooseMeeting(team.id, {
    day: slot.day,
    start: slot.start,
    end: toClock(Math.min(toMinutes(slot.start) + project.min_meeting_minutes, toMinutes(slot.end))),
  }));

  return (
    <section className="meeting-planner" aria-labelledby="meeting-planner-title">
      <h3 id="meeting-planner-title">회의 시간 정하기</h3>
      {team.meeting ? (
        <div className="meeting-planner__chosen" role="status">
          <strong>정기 회의 · 매주 {dayLabels[team.meeting.day]} {team.meeting.start}–{team.meeting.end}</strong>
          <div className="course-page__heading">
            <button className="button" type="button" onClick={() => downloadMeetingIcs({ title: project.title + ' ' + team.number + '팀 회의', ...team.meeting })}>
              캘린더에 추가 (.ics)
            </button>
            <button className="button button--secondary" type="button" disabled={busy} onClick={() => run(() => chooseMeeting(team.id, null))}>다시 정하기</button>
          </div>
        </div>
      ) : <p className="registration-intro">마음에 드는 후보에 투표하고, 정해지면 '이 시간으로 확정'을 눌러 주세요.</p>}
      <ul className="meeting-planner__votes" role="list">
        {slots.map((slot) => {
          const key = slotKey(slot);
          const voters = team.votes?.[key] ?? [];
          const mine = voters.includes(userId);
          return (
            <li key={key}>
              <span>{dayLabels[slot.day]} {slot.start}–{slot.end}</span>
              <span className="meeting-planner__count">{voters.length}/{team.members.length}명</span>
              <button className={'button ' + (mine ? '' : 'button--secondary')} type="button" aria-pressed={mine} disabled={busy} onClick={() => toggle(key)}>
                {mine ? '좋아요 취소' : '좋아요'}
              </button>
              {!team.meeting && <button className="button button--secondary" type="button" disabled={busy} onClick={() => choose(slot)}>이 시간으로 확정</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// 확정된 팀원에게만 보이는 연락처: 메일 앱으로 한 번에 보내거나 주소를 복사해 단톡방 초대 등에 쓴다
function TeamContact({ members, userId }) {
  const [copied, setCopied] = useState('');
  const others = members.filter(({ user_id, email }) => user_id !== userId && email).map(({ email }) => email);
  if (!others.length) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(others.join(', '));
      setCopied('팀원 이메일을 복사했습니다.');
    } catch {
      setCopied('복사하지 못했습니다. 주소를 직접 선택해 복사해 주세요.');
    }
  }

  return (
    <div className="course-page__heading">
      <a className="button" href={'mailto:' + others.join(',')}><Mail size={16} aria-hidden="true" /> 팀원에게 메일 보내기</a>
      <button className="button button--secondary" type="button" onClick={copy}>이메일 모두 복사</button>
      {copied && <span className="registration-intro" role="status">{copied}</span>}
    </div>
  );
}

export default function TeamDetailPage() {
  const { projectId, teamId } = useParams();
  const { user } = useMockAuth();
  const { projects } = useMockCourseProjects();
  const { options, project, team, denied } = getMyTeamSelection(projects, { projectId, teamId });
  if (denied) {
    return (
      <PageFrame title="팀 정보를 볼 수 없습니다">
        <p className="registration-intro" role="alert">본인이 참여한 팀플 또는 본인에게 배정된 확정 팀을 선택해 주세요.</p>
        <div className="managed-course__actions"><Link className="button button--secondary" to="/teams">내 팀으로 돌아가기</Link></div>
      </PageFrame>
    );
  }
  return (
    <div className="course-page team-page">
      <PageFrame title="내 팀">
        <p className="registration-intro">배정된 팀과 함께 가능한 회의시간을 확인하세요.</p>
        {project && <TeamProjectSelector options={options} project={project} />}
      </PageFrame>
      {!project ? (
        <section className="card course-page__panel">
          <EmptyState message="참여 중인 팀플이 없습니다.">
            <p>팀플에 참여하면 여기에서 매칭 상태와 확정된 팀을 확인할 수 있습니다.</p>
            <Link className="button button--secondary dashboard-panel__action" to="/courses">내 수업 확인</Link>
          </EmptyState>
        </section>
      ) : team ? (
        <AssignedTeam key={team.id} team={team} project={project} userId={user.id} />
      ) : <TeamAssignmentStatus project={project} />}
    </div>
  );
}
