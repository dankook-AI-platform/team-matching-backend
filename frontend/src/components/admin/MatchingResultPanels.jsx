import { getRecommendedSlots } from '../../mocks/teamService';
import { CommonAvailabilityTimetable, RecommendedMeetingList } from '../TeamAvailability';
import { formatDuration } from '../timetableLayout';
import { AdminSummary } from './AdminPanels';

export function MatchingResultSummary({ run, summary }) {
  return (
    <div className="matching-result-summary">
      <AdminSummary label="매칭 결과 요약" items={[
        ['매칭 대상', run.participants.length, '명'],
        ['팀 배정', summary.assigned, '명'],
        ['생성된 팀', summary.teams.length, '팀'],
        ['미배정', summary.unassigned.length, '명'],
        ['팀당 평균 주간 공통시간', formatDuration(summary.averageMinutes), ''],
        ['최소 회의시간 충족', summary.qualifying, '팀'],
      ]} />
    </div>
  );
}

function teamAvailability(team) {
  if (team.meeting_slots.length) return '최소 회의시간 충족';
  return team.weekly_common_minutes ? '최소 회의시간 미충족' : '공통 가용시간 없음';
}

function TeamFacts({ team }) {
  const longest = team.common_windows && Math.max(0, ...team.common_windows.map(({ minutes }) => minutes));
  return (
    <dl className="course-section-info">
      <div><dt>팀원 수</dt><dd>{team.members.length}명</dd></div>
      <div><dt>주간 공통시간</dt><dd>{formatDuration(team.weekly_common_minutes)}</dd></div>
      {longest != null && <div><dt>최장 연속 공통시간</dt><dd>{formatDuration(longest)}</dd></div>}
      <div><dt>추천 회의시간</dt><dd>{team.meeting_slots.length}개</dd></div>
    </dl>
  );
}

export function MatchingTeams({ teams, onSelect }) {
  const maxMinutes = Math.max(1, ...teams.map(({ weekly_common_minutes }) => weekly_common_minutes));
  return (
    <>
      <section className="card course-page__panel admin-stack" aria-labelledby="availability-comparison">
        <h2 id="availability-comparison">주간 공통 가용시간 비교</h2>
        <ul className="matching-bars" role="list">
          {teams.map(({ number, members, weekly_common_minutes }) => (
            <li key={number}>
              <span>{number}팀 · {members.length}명</span>
              <span className="matching-bar" aria-hidden="true"><span style={{ inlineSize: (weekly_common_minutes / maxMinutes) * 100 + '%' }} /></span>
              <strong>{formatDuration(weekly_common_minutes)}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section className="card course-page__panel" aria-labelledby="matching-teams">
        <h2 id="matching-teams">팀별 배정 결과</h2>
        <ul className="course-projects__grid" role="list">
          {teams.map((team) => (
            <li className="card course-project-card" key={team.number}>
              <h3>{team.number}팀</h3>
              <p className="course-page__note">{team.members.map(({ display_name }) => display_name).join(', ')}</p>
              <TeamFacts team={team} />
              <div className="course-page__heading">
                <span className={team.meeting_slots.length ? 'course-status-badge' : 'project-badge project-badge--pending'}>{teamAvailability(team)}</span>
                <button className="button button--secondary" type="button" onClick={() => onSelect(team)} aria-label={team.number + '팀 상세 보기'}>상세 보기</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function MatchingTeamDetail({ team, minimumMinutes }) {
  const slots = getRecommendedSlots(team, minimumMinutes);
  return (
    <div className="admin-stack">
      <TeamFacts team={team} />
      <p className="registration-intro">{teamAvailability(team)}</p>
      <div>
        <h3>팀원</h3>
        <ul>{team.members.map(({ user_id, display_name }) => <li key={user_id}>{display_name}</li>)}</ul>
      </div>
      <div>
        <h3>팀 공통 가용시간</h3>
        <CommonAvailabilityTimetable team={team} slots={slots} />
      </div>
      <div>
        <h3>추천 회의시간</h3>
        <RecommendedMeetingList team={team} slots={slots} />
      </div>
    </div>
  );
}
