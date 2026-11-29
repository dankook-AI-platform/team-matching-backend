export const dayLabels = {
  MON: '월요일',
  TUE: '화요일',
  WED: '수요일',
  THU: '목요일',
  FRI: '금요일',
  SAT: '토요일',
  SUN: '일요일',
};

export const weekdays = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
export const defaultTimetableRange = { days: weekdays, start: 9 * 60, end: 21 * 60 };

export function toMinutes(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

export function formatDuration(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && hours + '시간', (minutes || !hours) && minutes + '분'].filter(Boolean).join(' ');
}

export function getTimetableRange(entries) {
  let { start, end, days } = defaultTimetableRange;
  for (const entry of entries) {
    const from = toMinutes(entry.start);
    const to = toMinutes(entry.end);
    if (!Object.hasOwn(dayLabels, entry.day) || !(from < to)) continue;
    start = Math.min(start, Math.floor(from / 60) * 60);
    end = Math.max(end, Math.ceil(to / 60) * 60);
    if (!weekdays.includes(entry.day)) days = Object.keys(dayLabels);
  }
  return { start, end, days };
}

function positionOverlappingEvents(events) {
  const groups = [];
  let group;
  let groupEnd = 0;

  for (const event of events) {
    if (!group || event.startMinute >= groupEnd) {
      group = [];
      groups.push(group);
    }
    group.push(event);
    groupEnd = Math.max(groupEnd, event.endMinute);
  }

  return groups.flatMap((groupEvents) => {
    const laneEnds = [];
    const positioned = groupEvents.map((event) => {
      const vacantLane = laneEnds.findIndex((end) => end <= event.startMinute);
      const lane = vacantLane === -1 ? laneEnds.length : vacantLane;
      laneEnds[lane] = event.endMinute;
      return { ...event, lane };
    });
    return positioned.map((event) => ({ ...event, laneCount: laneEnds.length }));
  });
}

// 과목마다 또렷이 구분되는 밝은 색 (에브리타임 시간표처럼). 이웃한 순서끼리 색상이 멀어지게 섞어 둔 순서다.
const courseHuePalette = [350, 205, 40, 150, 265, 15, 180, 300, 90, 230, 330, 120];

export function getCourseHues(entries) {
  const courseNames = [...new Set(entries.map((entry) => entry.course_name).filter(Boolean))].sort();
  return new Map(courseNames.map((name, index) => [name, courseHuePalette[index % courseHuePalette.length]]));
}

export function layoutTimetable(entries, busyIntervals, range = defaultTimetableRange) {
  const courseHues = getCourseHues(entries);
  const events = [
    ...entries.map((entry) => ({
      ...entry,
      kind: 'class',
      label: entry.course_name || '과목 미확인',
      hue: courseHues.get(entry.course_name) ?? 245,
    })),
    ...busyIntervals.map((entry) => ({ ...entry, kind: 'personal', label: entry.label })),
  ].map((event) => ({
    ...event,
    startMinute: Math.max(range.start, toMinutes(event.start)),
    endMinute: Math.min(range.end, toMinutes(event.end)),
  })).filter(({ startMinute, endMinute }) => startMinute < endMinute);

  return range.days.map((day) => ({
    day,
    events: positionOverlappingEvents(events
      .filter((event) => event.day === day)
      .sort((first, second) => first.startMinute - second.startMinute || first.endMinute - second.endMinute)),
  }));
}
