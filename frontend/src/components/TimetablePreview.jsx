import ReviewDialog from './ReviewDialog';
import WeeklyTimetable from './WeeklyTimetable';
import { dayLabels, getTimetableRange, toMinutes } from './timetableLayout';
import { courseBlockLabel } from './ReviewCourses';

export default function TimetablePreview({ issues, onClose }) {
  const displayed = [];
  const unplaced = [];
  for (const issue of issues) {
    const { entry, fields, conflict, unconfirmed } = issue;
    if (!Object.hasOwn(dayLabels, entry.day) || !(toMinutes(entry.start) < toMinutes(entry.end))) {
      unplaced.push(entry);
    } else {
      const warning = [conflict && '시간 중복', (fields.length || unconfirmed) && '확인 필요'].filter(Boolean).join(' · ');
      displayed.push({ ...entry, warning });
    }
  }

  return (
    <ReviewDialog title="시간표 미리보기" onClose={onClose} wide>
      {displayed.length ? (
        <WeeklyTimetable entries={displayed} range={getTimetableRange(displayed)} />
      ) : (
        <p className="registration-intro">시간표에 표시할 수업이 없습니다.</p>
      )}
      {unplaced.length > 0 && (
        <div className="review-preview__unplaced">
          <p>요일이나 시간이 확인되지 않은 수업은 목록에서 확인해 주세요.</p>
          <ul>{unplaced.map((entry) => <li key={entry.id}>{courseBlockLabel(entry)}</li>)}</ul>
        </div>
      )}
    </ReviewDialog>
  );
}
