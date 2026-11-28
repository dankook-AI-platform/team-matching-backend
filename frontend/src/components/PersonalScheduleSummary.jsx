import { Link } from 'react-router';
import ReviewDialog from './ReviewDialog';
import { dayLabels, formatDuration } from './timetableLayout';
import { availabilityDescription } from '../timetable/personalSchedule';

export function AvailabilityPreview({ availability, onClose }) {
  return (
    <ReviewDialog title="개인 가용시간 미리보기" onClose={onClose}>
      <p className="registration-intro">{availabilityDescription} · 총 {formatDuration(availability.minutes)}</p>
      <p className="registration-intro">수업과 개인 일정을 제외한 본인의 가능시간입니다. 팀원의 공통시간과 최종 매칭 결과는 별도로 산정됩니다.</p>
      <dl className="personal-availability-days">
        {availability.daily.map(({ day, ranges, minutes }) => (
          <div key={day}>
            <dt>{dayLabels[day]} <span>{formatDuration(minutes)}</span></dt>
            <dd>{ranges.length ? ranges.map(({ start, end }) => start + '–' + end).join(', ') : '가능 시간 없음'}</dd>
          </div>
        ))}
      </dl>
    </ReviewDialog>
  );
}

export default function PersonalScheduleSummary({ scheduleCount, blockCount, minutes, availability, onPreview }) {
  return (
    <dl className="my-timetable-summary personal-schedule-summary" aria-label="개인 일정 요약">
      <div className="card">
        <dt>등록된 개인 일정</dt>
        <dd>{scheduleCount}개</dd>
        <dd className="my-timetable-summary__note">요일별 시간 블록 {blockCount}개</dd>
      </div>
      <div className="card">
        <dt>주간 개인 일정 시간</dt>
        <dd>{formatDuration(minutes)}</dd>
      </div>
      <div className="card">
        <dt>주간 팀플 가능시간 미리보기</dt>
        {availability ? (
          <>
            <dd>{formatDuration(availability.minutes)}</dd>
            <dd className="my-timetable-summary__note">개인 가용시간 · {availabilityDescription}</dd>
            <dd><button className="button button--secondary personal-schedule-summary__action" type="button" onClick={onPreview}>요일별 보기</button></dd>
          </>
        ) : (
          <>
            <dd>시간표 미등록</dd>
            <dd className="my-timetable-summary__note">시간표를 등록하면 개인 가용시간을 미리 볼 수 있습니다.</dd>
            <dd><Link className="button button--secondary personal-schedule-summary__action" to="/timetable">내 시간표</Link></dd>
          </>
        )}
      </div>
    </dl>
  );
}
