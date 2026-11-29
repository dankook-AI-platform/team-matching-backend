import { useState } from 'react';
import { Link } from 'react-router';
import CourseDetailModal from '../components/CourseDetailModal';
import CourseForm from '../components/CourseForm';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import { courseBlockLabel } from '../components/ReviewCourses';
import ReviewDialog from '../components/ReviewDialog';
import TimetableCourseList from '../components/TimetableCourseList';
import TimetableSummary from '../components/TimetableSummary';
import WeeklyTimetable from '../components/WeeklyTimetable';
import { getCourseHues, getTimetableRange } from '../components/timetableLayout';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { useMockPersonalSchedules } from '../mocks/MockPersonalScheduleProvider';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { createParticipationLookup, groupTimetableCourses, summarizeManagedTimetable } from '../timetable/timetableManagement';
import { maxTimetableEntries } from '../timetable/timetableValidation';

export default function TimetablePage() {
  const { timetable, updateTimetableEntries } = useMockTimetable();
  const { busyIntervals } = useMockPersonalSchedules();
  const membership = useMockCourseMembership();
  const { entries } = timetable;
  const [showPersonal, setShowPersonal] = useState(true);
  const [dialog, setDialog] = useState(null);
  const visibleBusyIntervals = showPersonal ? busyIntervals : [];
  const getParticipation = createParticipationLookup(membership);
  const hasEntries = entries.length > 0;
  const canAdd = entries.length < maxTimetableEntries;
  const activeEntry = entries.find(({ id }) => id === dialog?.entryId);

  const closeDialog = () => setDialog(null);
  const addCourse = () => setDialog({ kind: 'form' });
  const showDetails = (entryId) => setDialog({ kind: 'detail', entryId });
  const editCourse = (entry) => setDialog({ kind: 'form', entryId: entry.id });
  const confirmDelete = (entry) => setDialog({ kind: 'delete', entryId: entry.id });

  function saveCourse(fields) {
    if (activeEntry) {
      updateTimetableEntries((previous) => previous.map((entry) =>
        entry.id === activeEntry.id ? { ...entry, ...fields } : entry));
    } else if (canAdd) {
      updateTimetableEntries((previous) => [...previous, fields]);
    }
    closeDialog();
  }

  function deleteCourse() {
    updateTimetableEntries((previous) => previous.filter(({ id }) => id !== activeEntry.id));
    closeDialog();
  }

  return (
    <div className="my-timetable">
      <PageFrame title="내 시간표">
        <div className="my-timetable-header">
          <p className="registration-intro">등록된 시간표를 확인하고 관리하세요.</p>
          <div className="managed-course__actions">
            {hasEntries ? (
              <button className="button button--secondary" type="button" onClick={() => setDialog({ kind: 'replace' })}>
                이미지 재등록
              </button>
            ) : (
              <Link className="button button--secondary" to="/timetable/upload">시간표 등록</Link>
            )}
            <button className="button" type="button" onClick={addCourse} disabled={!canAdd}>수업 직접 추가</button>
          </div>
        </div>
        {!canAdd && <p className="registration-intro my-timetable-limit">수업 시간 블록은 최대 {maxTimetableEntries}개까지 등록할 수 있습니다.</p>}
      </PageFrame>
      <TimetableSummary summary={summarizeManagedTimetable(entries)} joinedCount={membership.joinedSections.length} />

      <div className="my-timetable-columns">
        <section className="card my-timetable-panel" aria-labelledby="my-timetable-week">
          <div className="my-timetable-header">
            <h2 id="my-timetable-week">주간 시간표</h2>
            <label className="my-timetable-toggle">
              <input type="checkbox" checked={showPersonal} onChange={(event) => setShowPersonal(event.target.checked)} />
              개인 일정 표시
            </label>
          </div>
          {!hasEntries && (
            <EmptyState message="아직 등록된 시간표가 없습니다.">
              <p>시간표 이미지를 업로드하거나 수업을 직접 추가하여 시간표를 등록해 보세요.</p>
              <div className="managed-course__actions my-timetable-empty__actions">
                <Link className="button button--secondary" to="/timetable/upload">시간표 이미지 등록</Link>
                <button className="button" type="button" onClick={addCourse}>수업 직접 추가</button>
              </div>
            </EmptyState>
          )}
          {(hasEntries || visibleBusyIntervals.length > 0) && (
            <WeeklyTimetable
              entries={entries}
              busyIntervals={visibleBusyIntervals}
              range={getTimetableRange([...entries, ...visibleBusyIntervals])}
              onEntrySelect={showDetails}
              getBusyIntervalDestination={() => ({ to: '/busy-intervals' })}
            />
          )}
        </section>

        <TimetableCourseList
          courses={groupTimetableCourses(entries)}
          hues={getCourseHues(entries)}
          getParticipation={getParticipation}
          onSelect={showDetails}
          onEdit={editCourse}
          onDelete={confirmDelete}
        />
      </div>

      {dialog?.kind === 'detail' && activeEntry && (
        <CourseDetailModal
          entry={activeEntry}
          participation={getParticipation(activeEntry)}
          busyIntervals={busyIntervals}
          onClose={closeDialog}
          onEdit={editCourse}
          onDelete={confirmDelete}
        />
      )}
      {dialog?.kind === 'form' && (
        <ReviewDialog title={activeEntry ? '수업 시간 블록 수정' : '수업 직접 추가'} onClose={closeDialog}>
          <CourseForm
            entry={activeEntry}
            entries={entries}
            busyIntervals={busyIntervals}
            onSave={saveCourse}
            onCancel={closeDialog}
          />
        </ReviewDialog>
      )}
      {dialog?.kind === 'delete' && activeEntry && (
        <ReviewDialog title="시간 블록 삭제" onClose={closeDialog}>
          <p>{courseBlockLabel(activeEntry)} 시간 블록 하나를 삭제할까요?</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={closeDialog}>취소</button>
            <button className="button" type="button" onClick={deleteCourse}>삭제</button>
          </div>
        </ReviewDialog>
      )}
      {dialog?.kind === 'replace' && (
        <ReviewDialog title="시간표 이미지 재등록" onClose={closeDialog}>
          <p>새 인식 결과를 확인하고 저장하면 기존 시간표가 교체됩니다.</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={closeDialog}>취소</button>
            <Link className="button" to="/timetable/upload">이미지 재등록 계속</Link>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}
