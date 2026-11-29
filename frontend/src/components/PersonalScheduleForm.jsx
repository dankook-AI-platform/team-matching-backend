import { useId, useState } from 'react';
import { personalScheduleTypes } from '../config/personalScheduleTypes';
import { getPersonalScheduleWarnings, normalizePersonalSchedule, validatePersonalSchedule } from '../timetable/personalSchedule';
import { dayLabels } from './timetableLayout';

const emptySchedule = { label: '', type: 'other', days: [], start: '', end: '', memo: '' };
const timeFields = [
  { name: 'start', label: '시작 시간', placeholder: '17:00' },
  { name: 'end', label: '종료 시간', placeholder: '21:00' },
];

export default function PersonalScheduleForm({ schedule, busyIntervals, courses, onSave, onCancel }) {
  const prefix = useId();
  const [values, setValues] = useState(schedule ?? emptySchedule);
  const [submitted, setSubmitted] = useState(false);
  const normalized = normalizePersonalSchedule(values);
  const otherIntervals = busyIntervals.filter(({ scheduleId }) => scheduleId !== schedule?.id);
  const errors = validatePersonalSchedule(normalized, otherIntervals.length);
  const warnings = getPersonalScheduleWarnings(normalized, otherIntervals, courses);

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function toggleDay(day) {
    setValues((current) => ({
      ...current,
      days: current.days.includes(day) ? current.days.filter((value) => value !== day) : [...current.days, day],
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!Object.keys(errors).length) onSave(normalized);
  }

  function errorFor(name) {
    return submitted && errors[name] && (
      <p className="registration-error" id={prefix + '-' + name + '-error'} role="alert">{errors[name]}</p>
    );
  }

  function fieldProps(name) {
    return {
      name,
      value: values[name],
      id: prefix + '-' + name,
      'aria-invalid': submitted && errors[name] ? true : undefined,
      'aria-describedby': submitted && errors[name] ? prefix + '-' + name + '-error' : undefined,
      onChange: change,
    };
  }

  return (
    <form className="course-form personal-schedule-form" noValidate onSubmit={handleSubmit}>
      {schedule && <p className="registration-intro course-form__hint">선택한 모든 요일에 같은 시간이 적용됩니다. 요일을 선택하거나 해제해 반복 범위를 바꿀 수 있습니다.</p>}
      <div className="course-form__field">
        <label htmlFor={prefix + '-label'}>일정 이름 (필수)</label>
        <input {...fieldProps('label')} required />
        {errorFor('label')}
      </div>
      <div className="course-form__field">
        <label htmlFor={prefix + '-type'}>일정 유형 (선택)</label>
        <select {...fieldProps('type')}>
          {Object.entries(personalScheduleTypes).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <fieldset className="course-form__field personal-schedule-days" aria-describedby={submitted && errors.days ? prefix + '-days-error' : undefined}>
        <legend>반복 요일 (필수)</legend>
        <div>
          {Object.entries(dayLabels).map(([day, label]) => (
            <label key={day}>
              <input type="checkbox" name="days" value={day} checked={values.days.includes(day)} onChange={() => toggleDay(day)} />
              {label}
            </label>
          ))}
        </div>
        {errorFor('days')}
      </fieldset>
      <p className="registration-intro course-form__hint">시간은 24시간제 HH:MM 형식으로 입력해 주세요.</p>
      {timeFields.map(({ name, label, placeholder }) => (
        <div className="course-form__field" data-field={name} key={name}>
          <label htmlFor={prefix + '-' + name}>{label} (필수)</label>
          <input {...fieldProps(name)} placeholder={placeholder} required />
          {errorFor(name)}
        </div>
      ))}
      <div className="course-form__field">
        <label htmlFor={prefix + '-memo'}>메모 (선택)</label>
        <textarea {...fieldProps('memo')} rows={2} />
      </div>
      {warnings.length > 0 && (
        <div className="course-form__hint personal-schedule-warnings" role="status">
          <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
          <p>겹치는 일정도 저장할 수 있습니다.</p>
        </div>
      )}
      {submitted && errors.limit && <p className="registration-error course-form__hint" role="alert">{errors.limit}</p>}
      <div className="review-actions course-form__hint">
        <button type="button" className="button button--secondary" onClick={onCancel}>취소</button>
        <button type="submit" className="button">저장</button>
      </div>
    </form>
  );
}
