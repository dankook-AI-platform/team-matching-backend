import { useId, useRef, useState } from 'react';
import { useBeforeUnload } from 'react-router';
import { dayLabels } from './timetableLayout';
import { findBusyIntervalConflicts, findCourseConflict, normalizeCourse, validateCourse } from '../timetable/timetableValidation';

const fields = [
  { name: 'course_name', label: '과목명', required: true },
  { name: 'day', label: '요일', required: true },
  { name: 'start', label: '시작 시간', placeholder: '09:00', required: true },
  { name: 'end', label: '종료 시간', placeholder: '10:30', required: true },
  { name: 'room', label: '강의실 (선택)' },
];

export default function CourseForm({ entry, entries, busyIntervals, onSave, onCancel }) {
  const prefix = useId();
  const changed = useRef(false);
  const [errors, setErrors] = useState({});
  const [timeRange, setTimeRange] = useState(entry);
  const conflicts = busyIntervals?.length ? findBusyIntervalConflicts(timeRange, busyIntervals) : [];

  useBeforeUnload((event) => {
    if (changed.current) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  function handleInput(event) {
    if (!busyIntervals?.length || !['day', 'start', 'end'].includes(event.target.name)) return;
    const { day, start, end } = event.currentTarget.elements;
    setTimeRange({ day: day.value, start: start.value, end: end.value });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = normalizeCourse(Object.fromEntries(new FormData(form)));
    const fieldErrors = validateCourse(values);
    const firstError = Object.keys(fieldErrors)[0];
    if (firstError) {
      setErrors(fieldErrors);
      form.elements.namedItem(firstError).focus();
      return;
    }
    const conflict = findCourseConflict(values, entries, entry?.id);
    if (conflict) {
      setErrors({ conflict });
      return;
    }
    onSave(values);
  }

  return (
    <form
      className="course-form"
      noValidate
      onSubmit={handleSubmit}
      onChange={() => { changed.current = true; }}
      onInput={handleInput}
    >
      <p className="registration-intro course-form__hint">시간은 24시간제 HH:MM 형식으로 입력해 주세요.</p>
      {fields.map(({ name, label, placeholder, required }) => {
        const id = prefix + '-' + name;
        const props = {
          id,
          name,
          required,
          defaultValue: entry?.[name] ?? '',
          'aria-invalid': errors[name] ? true : undefined,
          'aria-describedby': errors[name] ? id + '-error' : undefined,
        };

        return (
          <div className="course-form__field" key={name} data-field={name}>
            <label htmlFor={id}>{label}</label>
            {name === 'day' ? (
              <select {...props}>
                <option value="">요일 선택</option>
                {Object.entries(dayLabels).map(([value, day]) => <option value={value} key={value}>{day}</option>)}
              </select>
            ) : (
              <input {...props} type="text" placeholder={placeholder} />
            )}
            {errors[name] && <p id={id + '-error'} className="registration-error" role="alert">{errors[name]}</p>}
          </div>
        );
      })}
      {errors.conflict && <p className="registration-error course-form__hint" role="alert">{errors.conflict}</p>}
      {conflicts.length > 0 && (
        <p className="review-notice course-form__hint" role="status">
          개인 일정({conflicts.map(({ label }) => label).join(', ')})과 시간이 겹칩니다. 수업은 저장할 수 있습니다.
        </p>
      )}
      <div className="review-actions course-form__hint">
        <button type="button" className="button button--secondary" onClick={onCancel}>취소</button>
        <button type="submit" className="button">{entry ? '수정 완료' : '수업 추가'}</button>
      </div>
    </form>
  );
}
