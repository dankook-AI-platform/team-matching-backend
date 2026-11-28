import { formatDuration } from './timetableLayout';

export default function TimetableSummary({ summary, joinedCount }) {
  return (
    <dl className="my-timetable-summary" aria-label="시간표 요약">
      <div className="card">
        <dt>등록된 과목</dt>
        <dd>{summary.courses}개</dd>
        <dd className="my-timetable-summary__note">수업 시간 블록 {summary.blocks}개</dd>
      </div>
      <div className="card">
        <dt>주간 총 수업시간</dt>
        <dd>{formatDuration(summary.minutes)}</dd>
        {summary.untimed > 0 && (
          <dd className="my-timetable-summary__note">요일 또는 시간이 미정인 블록 {summary.untimed}개 제외</dd>
        )}
      </div>
      <div className="card">
        <dt>참여한 수업·분반</dt>
        <dd>{joinedCount}개</dd>
      </div>
    </dl>
  );
}
