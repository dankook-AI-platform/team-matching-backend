import { Link } from 'react-router';
import ReviewDialog from './ReviewDialog';
import { dayLabels } from './timetableLayout';
import { describeSection, getCourseDestination, getParticipationLabel } from '../timetable/timetableManagement';
import { findBusyIntervalConflicts } from '../timetable/timetableValidation';

export default function CourseDetailModal({ entry, participation, busyIntervals, onClose, onEdit, onDelete }) {
  const conflicts = findBusyIntervalConflicts(entry, busyIntervals);

  return (
    <ReviewDialog title={entry.course_name || '과목명 미확인'} onClose={onClose}>
      <dl className="managed-course-detail">
        <div><dt>요일</dt><dd>{dayLabels[entry.day] || '요일 미정'}</dd></div>
        <div><dt>시작 시간</dt><dd>{entry.start || '시간 미정'}</dd></div>
        <div><dt>종료 시간</dt><dd>{entry.end || '시간 미정'}</dd></div>
        <div><dt>강의실</dt><dd>{entry.room || '미입력'}</dd></div>
        <div><dt>연결된 수업·분반</dt><dd>{describeSection(participation.section)}</dd></div>
        <div><dt>참여 상태</dt><dd>{getParticipationLabel(participation)}</dd></div>
      </dl>
      {conflicts.length > 0 && (
        <p className="review-notice">개인 일정({conflicts.map(({ label }) => label).join(', ')})과 시간이 겹칩니다.</p>
      )}
      <div className="review-actions">
        <button className="button button--secondary" type="button" onClick={() => onEdit(entry)}>수정</button>
        <button className="button button--secondary" type="button" onClick={() => onDelete(entry)}>시간 블록 삭제</button>
        <Link className="button" {...getCourseDestination(entry, participation)}>
          {participation.joined ? '수업 상세' : '초대 코드로 수업 참여'}
        </Link>
      </div>
    </ReviewDialog>
  );
}
