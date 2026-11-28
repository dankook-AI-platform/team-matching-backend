import { useId, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import { AdminPageHeading, coursePath, projectPath } from '../../components/admin/AdminPanels';
import { dayLabels } from '../../components/timetableLayout';
import { useMockCourseRecords } from '../../mocks/MockCourseMembershipProvider';
import { mockSemester } from '../../mocks/studentDashboard';
import { describeSection } from '../../timetable/timetableManagement';

function Field({ label, children, ...props }) {
  const id = useId();
  return (
    <div className="course-form__field">
      <label htmlFor={id}>{label}</label>
      {children ? <select id={id} {...props}>{children}</select> : <input id={id} {...props} />}
    </div>
  );
}

function CreateActions({ error, cancelTo, submit }) {
  return (
    <>
      {error && <p className="registration-error course-form__hint" role="alert">{error}</p>}
      <div className="review-actions course-form__hint">
        <Link className="button button--secondary" to={cancelTo}>취소</Link>
        <button className="button" type="submit">{submit}</button>
      </div>
    </>
  );
}

export function AdminCourseCreatePage() {
  const navigate = useNavigate();
  const { createCourse } = useMockCourseRecords();
  const [error, setError] = useState('');
  const [year, term] = mockSemester.id.split('-');

  async function submit(event) {
    event.preventDefault();
    const result = await createCourse(Object.fromEntries(new FormData(event.currentTarget)));
    if (result.error) setError(result.error);
    else navigate(coursePath(result.section.id), { replace: true });
  }

  return (
    <div className="course-page">
      <AdminPageHeading title="수업 개설" description="수업·분반을 개설합니다. 개설하면 학생에게 나눠 줄 초대 코드가 발급됩니다." />
      <section className="card course-page__panel">
        <form className="course-form" noValidate onSubmit={submit}>
          <Field label="과목명" name="course_name" required maxLength={100} />
          <Field label="분반" name="section_number" required maxLength={20} />
          <Field label="학년도" name="academic_year" inputMode="numeric" defaultValue={year} maxLength={4} required />
          <Field label="학기" name="term" defaultValue={term} required>
            <option value="1">1학기</option><option value="2">2학기</option>
          </Field>
          <Field label="담당 교수 (선택)" name="instructor" maxLength={100} />
          <Field label="강의실 (선택)" name="room" maxLength={100} />
          <p className="registration-intro course-form__hint">수업시간을 등록하려면 요일과 시작·종료 시간을 함께 입력해 주세요.</p>
          <Field label="수업 요일 (선택)" name="day" defaultValue="">
            <option value="">요일 선택</option>
            {Object.entries(dayLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Field>
          <Field label="시작 시간 (선택)" type="time" name="start" />
          <Field label="종료 시간 (선택)" type="time" name="end" />
          <label className="course-form__field course-form__hint">수업 설명 (선택)
            <textarea className="admin-textarea" name="description" maxLength={500} rows={3} />
          </label>
          <CreateActions error={error} cancelTo="/admin/courses" submit="수업 개설" />
        </form>
      </section>
    </div>
  );
}

const projectTypes = [
  ['recruit', '모집형', '참여를 신청한 학생들을 대상으로 팀 매칭을 진행합니다.'],
  ['auto', '자동형', '이 분반에 참여하고 해당 과목을 시간표에 등록했으며 공유에 동의한 학생이 대상입니다.'],
];

export function AdminProjectCreatePage() {
  const { course: { section }, createProject } = useOutletContext();
  const navigate = useNavigate();
  const [matchingType, setMatchingType] = useState('recruit');
  const [error, setError] = useState('');
  const created = useRef(false);
  const path = coursePath(section.id) + '/projects';

  async function submit(event) {
    event.preventDefault();
    if (created.current) return;
    created.current = true;
    const result = await createProject(section.id, Object.fromEntries(new FormData(event.currentTarget)));
    if (result.error) {
      created.current = false;
      setError(result.error);
    } else {
      navigate(projectPath(section.id, result.project.id), { replace: true });
    }
  }

  return (
    <div className="course-page">
      <AdminPageHeading title="팀플 생성" description={describeSection(section)} />
      <section className="card course-page__panel">
        <form className="course-form" noValidate onSubmit={submit}>
          <Field label="팀플 제목" name="title" required maxLength={100} />
          <fieldset className="course-form__hint admin-type-selector">
            <legend>매칭 방식</legend>
            {projectTypes.map(([type, label, description]) => (
              <label key={type}>
                <input type="radio" name="matching_type" value={type} checked={matchingType === type} onChange={() => setMatchingType(type)} />
                <span><strong>{label}</strong><span>{description}</span></span>
              </label>
            ))}
          </fieldset>
          <Field label="최대 팀 인원 (2~20명)" type="number" name="team_size" defaultValue={4} min={2} max={20} required />
          <Field label="최소 회의시간 (30~240분)" type="number" name="min_meeting_minutes" defaultValue={60} min={30} max={240} required />
          {matchingType === 'recruit' && <Field label="신청 마감 (한국 시간, 선택)" type="datetime-local" name="deadline" />}
          <CreateActions error={error} cancelTo={path} submit="팀플 생성" />
        </form>
      </section>
    </div>
  );
}
