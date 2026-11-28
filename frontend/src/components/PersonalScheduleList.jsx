import EmptyState from './EmptyState';
import ReviewDialog from './ReviewDialog';
import { personalScheduleTypes } from '../config/personalScheduleTypes';
import { describeScheduleDays } from '../timetable/personalSchedule';

export function PersonalScheduleDetail({ schedule, onClose, onEdit, onDelete }) {
  const type = personalScheduleTypes[schedule.type] ?? personalScheduleTypes.other;

  return (
    <ReviewDialog title={schedule.label} onClose={onClose}>
      <dl className="managed-course-detail personal-schedule-detail">
        <div><dt>일정 유형</dt><dd>{type.label}</dd></div>
        <div><dt>반복</dt><dd>매주</dd></div>
        <div><dt>요일</dt><dd>{describeScheduleDays(schedule)}</dd></div>
        <div><dt>시간</dt><dd>{schedule.start}–{schedule.end}</dd></div>
        {schedule.memo && <div className="personal-schedule-detail__memo"><dt>메모</dt><dd>{schedule.memo}</dd></div>}
      </dl>
      <div className="review-actions">
        <button className="button button--secondary" type="button" onClick={onDelete}>삭제</button>
        <button className="button" type="button" onClick={onEdit}>수정</button>
      </div>
    </ReviewDialog>
  );
}

export default function PersonalScheduleList({ schedules, onAdd, onSelect, onEdit, onDelete }) {
  return (
    <section className="card my-timetable-panel" aria-labelledby="personal-schedule-list">
      <h2 id="personal-schedule-list">등록된 개인 일정</h2>
      {schedules.length ? (
        <ul className="my-timetable-courses" role="list">
          {schedules.map((schedule) => {
            const type = personalScheduleTypes[schedule.type] ?? personalScheduleTypes.other;
            return (
              <li className="managed-course personal-schedule-card" key={schedule.id} style={{ '--event-hue': type.hue }}>
                <h3>
                  <button className="managed-course__block" type="button" onClick={() => onSelect(schedule.id)}>
                    <strong>{schedule.label}</strong>
                    <span>{type.label}</span>
                  </button>
                </h3>
                <div className="personal-schedule-card__body">
                  <p><strong>{schedule.start}–{schedule.end}</strong></p>
                  <p>매주 {describeScheduleDays(schedule)}</p>
                  <div className="managed-course__actions">
                    <button className="button button--secondary" type="button" aria-label={schedule.label + ' 수정'} onClick={() => onEdit(schedule.id)}>수정</button>
                    <button className="button button--secondary" type="button" aria-label={schedule.label + ' 삭제'} onClick={() => onDelete(schedule.id)}>삭제</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState message="아직 등록된 개인 일정이 없습니다.">
          <p>아르바이트, 통학 등 팀플에 참여하기 어려운 시간을 등록해 보세요.</p>
          <button className="button my-timetable-empty__actions" type="button" onClick={onAdd}>개인 일정 추가</button>
        </EmptyState>
      )}
    </section>
  );
}
