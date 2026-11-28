import { Link } from 'react-router';
import { courseBlockLabel } from './ReviewCourses';
import { dayLabels } from './timetableLayout';
import { describeSection, getCourseDestination, getParticipationLabel } from '../timetable/timetableManagement';

export default function TimetableCourseList({ courses, hues, getParticipation, onSelect, onEdit, onDelete }) {
  return (
    <section className="card my-timetable-panel" aria-labelledby="my-timetable-courses">
      <h2 id="my-timetable-courses">등록된 수업</h2>
      {courses.length ? (
        <ul className="my-timetable-courses" role="list">
          {courses.map(({ name, blocks }) => (
            <li className="managed-course" key={name} style={{ '--event-hue': hues.get(name) ?? 245 }}>
              <h3>{name || '과목명 미확인'}</h3>
              <ul className="managed-course__blocks" role="list">
                {blocks.map((entry) => {
                  const participation = getParticipation(entry);
                  const label = courseBlockLabel(entry);
                  return (
                    <li key={entry.id}>
                      <button className="managed-course__block" type="button" aria-label={label + ' 보기'} onClick={() => onSelect(entry.id)}>
                        <strong>{dayLabels[entry.day] || '요일 미정'} · {entry.start && entry.end ? entry.start + '–' + entry.end : '시간 미정'}</strong>
                        <span>{entry.room || '강의실 미입력'}</span>
                      </button>
                      <p className="managed-course__participation">
                        <span>{getParticipationLabel(participation)}</span>
                        {participation.section && <span>{describeSection(participation.section)}</span>}
                      </p>
                      <div className="managed-course__actions">
                        <button className="button button--secondary" type="button" aria-label={label + ' 수정'} onClick={() => onEdit(entry)}>
                          수정
                        </button>
                        <button className="button button--secondary" type="button" aria-label={label + ' 시간 블록 삭제'} onClick={() => onDelete(entry)}>
                          삭제
                        </button>
                        <Link className="button button--secondary" {...getCourseDestination(entry, participation)}>
                          {participation.joined ? '수업 상세' : '수업 참여'}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <p className="registration-intro">등록한 수업을 여기에서 확인할 수 있습니다.</p>
      )}
    </section>
  );
}
