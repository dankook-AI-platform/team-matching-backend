import { Copy } from 'lucide-react';
import { useState } from 'react';
import { getCommonTimeEntries, getMeetingAvailability } from '../mocks/teamService';
import EmptyState from './EmptyState';
import WeeklyTimetable from './WeeklyTimetable';
import { dayLabels, formatDuration } from './timetableLayout';

export function CommonAvailabilityTimetable({ team, slots }) {
  const entries = getCommonTimeEntries(team, slots);
  if (!entries?.length) {
    return (
      <EmptyState message={entries ? '이 팀의 공통 가용시간이 없습니다.' : '표시할 공통 가용시간 데이터가 없습니다.'} />
    );
  }
  return <WeeklyTimetable entries={entries} availability />;
}

function CopyMeetingButton({ projectTitle, time }) {
  const [feedback, setFeedback] = useState(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(projectTitle + ' · ' + time);
      setFeedback({ message: '회의시간을 복사했습니다.' });
    } catch {
      setFeedback({ message: '복사할 수 없습니다. 시간 문구를 선택해 직접 복사해 주세요.', error: true });
    }
  }

  return (
    <div className="meeting-copy">
      <button className="button button--secondary" type="button" onClick={copy} aria-label={time + ' 복사'}>
        <Copy size={16} aria-hidden="true" /> 복사
      </button>
      {feedback && (
        <p className={feedback.error ? 'registration-error' : 'course-page__note'} role={feedback.error ? 'alert' : 'status'}>
          {feedback.message}
        </p>
      )}
    </div>
  );
}

const emptyMessages = {
  'no-common-time': '팀원 모두가 비는 구간이 없습니다.',
  'below-minimum': '최소 연속 회의시간을 충족하는 구간이 없습니다.',
  unavailable: '추천 회의시간 데이터가 제공되지 않았습니다.',
};

export function RecommendedMeetingList({ team, slots, projectTitle }) {
  const status = getMeetingAvailability(team, slots);
  if (status !== 'recommended') {
    return (
      <EmptyState message={emptyMessages[status]}>
        {projectTitle && status !== 'unavailable' && <p>팀원들과 회의 가능한 시간을 함께 조율해 보세요.</p>}
      </EmptyState>
    );
  }

  return (
    <ol className="recommended-meetings">
      {slots.map(({ day, start, end, minutes }, index) => {
        const time = dayLabels[day] + ' ' + start + '–' + end;
        return (
          <li key={day + start}>
            <div className="course-page__heading">
              <strong>{time}</strong>
              {index === 0 && <span className="course-status-badge">최장 연속 시간</span>}
            </div>
            <p className="course-page__note">{formatDuration(minutes)} · 모든 팀원 참여 가능</p>
            {projectTitle && <CopyMeetingButton projectTitle={projectTitle} time={time} />}
          </li>
        );
      })}
    </ol>
  );
}
