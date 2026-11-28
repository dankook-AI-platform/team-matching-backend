import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import CourseSectionInfo, { CourseStatusBadge } from '../components/CourseSectionInfo';
import InviteCodeForm from '../components/InviteCodeForm';
import PageFrame from '../components/PageFrame';
import ReviewDialog from '../components/ReviewDialog';
import { dayLabels } from '../components/timetableLayout';
import { canLinkTimetableEntry } from '../mocks/courseInviteService';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { createParticipationLookup, describeSection, getParticipationLabel } from '../timetable/timetableManagement';

function CourseJoinGuide() {
  return (
    <aside className="card course-page__panel" aria-labelledby="course-join-guide">
      <h2 id="course-join-guide">수업 참여 방법</h2>
      <ol className="course-join-guide">
        <li>교수자 또는 관리자에게 초대 코드를 전달받습니다.</li>
        <li>초대 코드를 입력합니다.</li>
        <li>참여 대상 수업·분반을 확인하고 참여합니다.</li>
        <li>내 수업에서 해당 수업의 팀플을 확인합니다.</li>
      </ol>
    </aside>
  );
}
function CourseJoinResult({ section }) {
  return (
    <section className="card course-page__panel" aria-labelledby="course-join-result">
      <div className="course-page__heading">
        <h2 id="course-join-result">수업 참여 완료</h2>
        <CourseStatusBadge />
      </div>
      <p role="status">{describeSection(section)}에 참여했습니다.</p>
      <div className="managed-course__actions">
        <Link className="button" to="/courses">내 수업</Link>
        <Link className="button button--secondary" to={'/courses/' + section.id}>수업 상세 보기</Link>
      </div>
    </section>
  );
}

function UnjoinedTimetableCourses({ choices, onSelect }) {
  return (
    <section className="card course-page__panel" aria-labelledby="unjoined-timetable-title">
      <h2 id="unjoined-timetable-title">시간표에서 참여할 수업</h2>
      {choices.length ? (
        <ul className="course-unjoined-list" role="list">
          {choices.map(({ entry, participation }) => (
            <li key={entry.id}>
              <h3>{entry.course_name}</h3>
              <p>{dayLabels[entry.day] ?? '요일 미정'} · {entry.start || '시작 미정'}–{entry.end || '종료 미정'} · {entry.room || '강의실 미입력'}</p>
              <p>{getParticipationLabel(participation)}{participation.section && ' · ' + describeSection(participation.section)}</p>
              <button
                className="button button--secondary"
                type="button"
                aria-label={entry.course_name + ' ' + (dayLabels[entry.day] ?? '') + ' 초대 코드로 참여'}
                onClick={() => onSelect(entry)}
              >
                초대 코드로 참여
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="registration-intro">시간표에서 연결하거나 참여할 수업이 없습니다.</p>
      )}
    </section>
  );
}

export function CourseJoinPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { timetable } = useMockTimetable();
  const membership = useMockCourseMembership();
  const inputRef = useRef(null);
  const confirming = useRef(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [joined, setJoined] = useState(null);
  const [linkEntry, setLinkEntry] = useState(false);
  const getParticipation = createParticipationLookup(membership);
  const selectedEntry = timetable.entries.find(({ id }) => id === state?.timetableEntryId);
  const selectedSection = selectedEntry ? getParticipation(selectedEntry).section : undefined;
  const choices = timetable.entries.map((entry) => ({ entry, participation: getParticipation(entry) }))
    .filter(({ participation }) => !participation.joined);
  const canLink = preview && canLinkTimetableEntry(selectedEntry, preview.section, membership.sectionLinks);

  function selectEntry(entry) {
    navigate('.', { replace: true, state: { timetableEntryId: entry.id } });
    setError('');
    setJoined(null);
    inputRef.current?.focus();
  }

  function changeCode(value) {
    setCode(value);
    setError('');
    setJoined(null);
  }

  function verify(event) {
    event.preventDefault();
    if (preview) return;
    const response = membership.verifyInvite(code);
    if (!response.success) {
      setError(response.error.message);
      return;
    }
    confirming.current = false;
    setLinkEntry(false);
    setError('');
    setPreview({ code, section: response.data.section });
  }

  function confirm() {
    if (confirming.current) return;
    confirming.current = true;
    const response = membership.joinCourse(preview.code, canLink && linkEntry ? selectedEntry : undefined);
    setPreview(null);
    if (!response.success) {
      setError(response.error.message);
      inputRef.current?.focus();
      return;
    }
    setCode('');
    setJoined(response.data.section);
  }

  return (
    <div className="course-page">
      <PageFrame title="수업 참여">
        <p className="registration-intro">초대 코드를 입력하여 수업·분반에 참여하세요.</p>
        <p className="course-page__note">현재 초대 코드 확인과 참여는 시연용이며, 참여 정보는 이 탭에 임시 저장됩니다.</p>
      </PageFrame>
      {joined && <CourseJoinResult section={joined} />}
      {selectedEntry && !joined && (
        <p className="review-notice" role="status">
          선택한 시간표 수업 · {selectedSection ? describeSection(selectedSection) : selectedEntry.course_name}
          {' · '}{dayLabels[selectedEntry.day] ?? '요일 미정'} {selectedEntry.start || '시작 미정'}–{selectedEntry.end || '종료 미정'}
        </p>
      )}
      <div className="course-join-grid">
        <InviteCodeForm code={code} error={error} inputRef={inputRef} reviewing={Boolean(preview)} onChange={changeCode} onSubmit={verify} />
        <CourseJoinGuide />
      </div>
      <UnjoinedTimetableCourses choices={choices} onSelect={selectEntry} />
      {preview && (
        <ReviewDialog title="참여할 수업 확인" onClose={() => setPreview(null)}>
          <CourseSectionInfo section={preview.section} />
          {canLink ? (
            <label className="course-link-entry">
              <input type="checkbox" checked={linkEntry} onChange={(event) => setLinkEntry(event.target.checked)} />
              이 분반을 선택한 시간표 블록에 연결
            </label>
          ) : selectedEntry && selectedSection?.id !== preview.section.id ? (
            <p className="registration-intro">
              선택한 시간표 수업은 {selectedSection ? describeSection(selectedSection) : selectedEntry.course_name}입니다.
              {' '}이 코드로는 {describeSection(preview.section)}에 참여합니다.
            </p>
          ) : null}
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={() => setPreview(null)}>취소</button>
            <button className="button" type="button" onClick={confirm}>수업 참여</button>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}

