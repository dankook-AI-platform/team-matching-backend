import { useState } from 'react';
import PageFrame from '../components/PageFrame';
import PersonalScheduleForm from '../components/PersonalScheduleForm';
import PersonalScheduleList, { PersonalScheduleDetail } from '../components/PersonalScheduleList';
import PersonalScheduleSummary, { AvailabilityPreview } from '../components/PersonalScheduleSummary';
import ReviewDialog from '../components/ReviewDialog';
import WeeklyTimetable from '../components/WeeklyTimetable';
import { getTimetableRange } from '../components/timetableLayout';
import { useMockPersonalSchedules } from '../mocks/MockPersonalScheduleProvider';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { describeScheduleDays, getPersonalAvailability, getWeeklyPersonalMinutes, maxBusyIntervals } from '../timetable/personalSchedule';

export default function BusyIntervalsPage() {
  const { timetable } = useMockTimetable();
  const { schedules, busyIntervals, updateSchedules } = useMockPersonalSchedules();
  const [showCourses, setShowCourses] = useState(true);
  const [dialog, setDialog] = useState(null);
  const active = schedules.find(({ id }) => id === dialog?.id);
  const courses = timetable.entries;
  const visibleCourses = showCourses ? courses : [];
  const availability = getPersonalAvailability(courses, busyIntervals);
  const canAdd = busyIntervals.length < maxBusyIntervals;

  const close = () => setDialog(null);
  const add = () => setDialog({ kind: 'form' });
  const showDetails = (id) => setDialog({ kind: 'detail', id });
  const edit = (id) => setDialog({ kind: 'form', id });
  const confirmDelete = (id) => setDialog({ kind: 'delete', id });

  function selectBlock(blockId) {
    const block = busyIntervals.find(({ id }) => id === blockId);
    if (block) showDetails(block.scheduleId);
  }

  function save(values) {
    updateSchedules((previous) => active
      ? previous.map((schedule) => schedule.id === active.id ? { ...values, id: active.id } : schedule)
      : [...previous, values]);
    close();
  }

  function remove() {
    updateSchedules((previous) => previous.filter(({ id }) => id !== active.id));
    close();
  }

  return (
    <div className="my-timetable personal-schedule">
      <PageFrame title="개인 일정">
        <div className="my-timetable-header">
          <p className="registration-intro">팀플에 참여하기 어려운 개인 일정을 등록하고 관리하세요.</p>
          <button className="button" type="button" onClick={add} disabled={!canAdd}>+ 개인 일정 추가</button>
        </div>
        {!canAdd && <p className="registration-intro my-timetable-limit">요일별 시간 블록을 최대 {maxBusyIntervals}개까지 저장할 수 있습니다.</p>}
      </PageFrame>
      <PersonalScheduleSummary
        scheduleCount={schedules.length}
        blockCount={busyIntervals.length}
        minutes={getWeeklyPersonalMinutes(busyIntervals)}
        availability={availability}
        onPreview={() => setDialog({ kind: 'availability' })}
      />
      <div className="my-timetable-columns">
        <section className="card my-timetable-panel" aria-labelledby="personal-schedule-week">
          <div className="my-timetable-header">
            <h2 id="personal-schedule-week">주간 일정표</h2>
            <label className="my-timetable-toggle">
              <input type="checkbox" checked={showCourses} onChange={(event) => setShowCourses(event.target.checked)} />
              수업 함께 표시
            </label>
          </div>
          <WeeklyTimetable
            entries={visibleCourses}
            busyIntervals={busyIntervals}
            range={getTimetableRange([...visibleCourses, ...busyIntervals])}
            onBusyIntervalSelect={selectBlock}
            personalFocus
          />
        </section>
        <div className="personal-schedule-side">
          <PersonalScheduleList schedules={schedules} onAdd={add} onSelect={showDetails} onEdit={edit} onDelete={confirmDelete} />
          <section className="card my-timetable-panel personal-schedule-privacy">
            <h2>개인 일정 활용 안내</h2>
            <p>개인 일정은 팀 매칭 및 회의시간 추천에 활용되며, 일정의 상세 내용은 다른 팀원에게 공개되지 않습니다.</p>
            <p>개인 일정은 매칭과 회의 시간 계산에만 쓰이고 다른 학생에게 보이지 않습니다.</p>
          </section>
        </div>
      </div>

      {dialog?.kind === 'detail' && active && (
        <PersonalScheduleDetail
          schedule={active}
          onClose={close}
          onEdit={() => edit(active.id)}
          onDelete={() => confirmDelete(active.id)}
        />
      )}
      {dialog?.kind === 'form' && (
        <ReviewDialog title={active ? '개인 일정 수정' : '개인 일정 추가'} onClose={close}>
          <PersonalScheduleForm schedule={active} busyIntervals={busyIntervals} courses={courses} onSave={save} onCancel={close} />
        </ReviewDialog>
      )}
      {dialog?.kind === 'delete' && active && (
        <ReviewDialog title="개인 일정 삭제" onClose={close}>
          <p><strong>{active.label}</strong> 일정의 {describeScheduleDays(active)} 시간 블록 {active.days.length}개를 삭제할까요?</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={close}>취소</button>
            <button className="button" type="button" onClick={remove}>삭제</button>
          </div>
        </ReviewDialog>
      )}
      {dialog?.kind === 'availability' && availability && <AvailabilityPreview availability={availability} onClose={close} />}
    </div>
  );
}
