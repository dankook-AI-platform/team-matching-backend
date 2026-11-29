import { Link } from 'react-router';
import { TriangleAlert } from 'lucide-react';
import { dayLabels, defaultTimetableRange, layoutTimetable } from './timetableLayout';

function ScheduleEvent({ event, entryDestination, onSelect, range, personalFocus }) {
  const { label, kind, day, start, end, room, startMinute, endMinute, hue, lane, laneCount } = event;
  const duration = endMinute - startMinute;
  const rangeDuration = range.end - range.start;
  const time = start + '–' + end;
  const extra = personalFocus && kind === 'personal' ? event.typeLabel : room;
  const details = [label, dayLabels[day], time, extra, kind === 'personal' ? '개인 일정' : event.warning]
    .filter(Boolean).join(', ');
  const props = {
    className: 'weekly-timetable__event weekly-timetable__event--' + kind,
    title: details,
    'data-compact': duration < 60 ? '' : undefined,
    'data-warning': event.warning ? '' : undefined,
    'data-recommended': event.recommended ? '' : undefined,
    style: {
      '--event-top': ((startMinute - range.start) / rangeDuration) * 100 + '%',
      '--event-height': (duration / rangeDuration) * 100 + '%',
      '--event-left': (lane / laneCount) * 100 + '%',
      '--event-width': (100 / laneCount) + '%',
      '--event-hue': hue,
    },
  };
  const content = (
    <>
      <strong>{event.warning && <TriangleAlert size={12} aria-hidden="true" />}{label}</strong>
      <span>{time}</span>
      {extra && duration >= 60 && laneCount === 1 && <span>{extra}</span>}
    </>
  );

  if (entryDestination) return <Link {...props} {...entryDestination} aria-label={details}>{content}</Link>;
  if (onSelect) {
    return <button {...props} type="button" aria-label={details} onClick={() => onSelect(event.id)}>{content}</button>;
  }
  return <div {...props}>{content}</div>;
}

export default function WeeklyTimetable({
  entries, busyIntervals = [], getEntryDestination, getBusyIntervalDestination, onEntrySelect, onBusyIntervalSelect,
  range = defaultTimetableRange, personalFocus = false, availability = false,
}) {
  const days = layoutTimetable(entries, busyIntervals, range);
  const duration = range.end - range.start;
  const hours = Array.from({ length: duration / 60 + 1 }, (_, index) => ({
    label: String(range.start / 60 + index).padStart(2, '0') + ':00',
    top: (index * 60 / duration) * 100 + '%',
  }));

  return (
    <div className="weekly-timetable" data-personal-focus={personalFocus ? '' : undefined} data-availability={availability ? '' : undefined}>
      <ul className="weekly-timetable__legend" aria-label="시간표 범례" role="list">
        {availability ? <><li>공통 가능</li><li>공통시간 외</li><li>추천 회의시간</li></> : <><li>수업</li><li>개인 일정</li></>}
        {entries.some(({ warning }) => warning) && (
          <li className="weekly-timetable__warning"><TriangleAlert size={13} aria-hidden="true" />확인 필요 또는 시간 중복</li>
        )}
      </ul>
      <div className="weekly-timetable__scroll" role="region" aria-label={availability ? '팀 공통 가용시간표' : '주간 시간표'} tabIndex={0}>
        <div className="weekly-timetable__grid" style={{ '--slot-count': duration / 30, '--day-count': days.length }}>
          <div className="weekly-timetable__label" aria-hidden="true">시간</div>
          {range.days.map((day) => (
            <div className="weekly-timetable__label" key={day} aria-hidden="true">{dayLabels[day]}</div>
          ))}
          <div className="weekly-timetable__axis" aria-hidden="true">
            {hours.map(({ label, top }) => <span key={label} style={{ top }}>{label}</span>)}
          </div>
          {days.map(({ day, events }) => (
            <div key={day} className="weekly-timetable__day" role="group" aria-label={dayLabels[day]}>
              {events.map((event) => (
                <ScheduleEvent
                  key={event.kind + '-' + event.id}
                  event={event}
                  range={range}
                  personalFocus={personalFocus}
                  entryDestination={event.kind === 'class' ? getEntryDestination?.(event) : getBusyIntervalDestination?.(event)}
                  onSelect={event.kind === 'class' ? onEntrySelect : onBusyIntervalSelect}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
