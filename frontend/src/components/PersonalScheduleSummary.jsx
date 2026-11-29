import { Link } from 'react-router';
import ReviewDialog from './ReviewDialog';
import { dayLabels, formatDuration, toMinutes } from './timetableLayout';
import { availabilityDescription } from '../timetable/personalSchedule';

const dayStart = 9 * 60;
const daySpan = 12 * 60; // 매칭 계산 범위 09:00–21:00

function AvailabilityBars({ daily }) {
  return (
    <ul className="availability-bars" aria-label="요일별 팀플 가능시간">
      {daily.map(({ day, minutes }) => (
        <li key={day} style={{ '--ratio': minutes / daySpan }} aria-label={dayLabels[day] + ' ' + formatDuration(minutes)}>
          <span className="availability-bars__bar" />
          <span className="availability-bars__label">{dayLabels[day].slice(0, 1)}</span>
          <span className="availability-bars__value">{Math.round(minutes / 6) / 10}h</span>
        </li>
      ))}
    </ul>
  );
}

export function AvailabilityPreview({ availability, onClose }) {
  return (
    <ReviewDialog title="개인 가용시간 미리보기" onClose={onClose}>
      <p className="registration-intro">{availabilityDescription} · 총 {formatDuration(availability.minutes)}</p>
      <p className="registration-intro">수업과 개인 일정을 제외한 본인의 가능시간입니다. 팀원의 공통시간과 최종 매칭 결과는 별도로 산정됩니다.</p>
      <dl className="personal-availability-days">
        {availability.daily.map(({ day, ranges, minutes }) => (
          <div key={day}>
            <dt>{dayLabels[day]} <span>{formatDuration(minutes)}</span></dt>
            <dd>
              <span className="availability-track" aria-hidden="true">
                {ranges.map(({ start, end }) => (
                  <span
                    key={start}
                    style={{
                      '--from': (toMinutes(start) - dayStart) / daySpan,
                      '--to': (toMinutes(end) - dayStart) / daySpan,
                    }}
                  />
                ))}
              </span>
              {ranges.length ? ranges.map(({ start, end }) => start + '–' + end).join(', ') : '가능 시간 없음'}
            </dd>
          </div>
        ))}
      </dl>
      <p className="availability-axis" aria-hidden="true"><span>09:00</span><span>15:00</span><span>21:00</span></p>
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
            <dd><AvailabilityBars daily={availability.daily} /></dd>
            <dd className="my-timetable-summary__note">월~금 09:00–21:00 중 수업·개인 일정이 없는 시간</dd>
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
