import { dayLabels, toMinutes, weekdays } from '../components/timetableLayout.js';
import { personalScheduleTypes } from '../config/personalScheduleTypes.js';
import { findBusyIntervalConflicts, validateTimeRange } from './timetableValidation.js';

const days = Object.keys(dayLabels);
export const maxBusyIntervals = 50;

const matchingStart = 9 * 60;
const matchingEnd = 21 * 60;
const slotMinutes = 30;
const slotsPerDay = (matchingEnd - matchingStart) / slotMinutes;

export function normalizePersonalSchedule(values) {
  return {
    label: values.label.trim(),
    type: Object.hasOwn(personalScheduleTypes, values.type) ? values.type : 'other',
    days: days.filter((day) => values.days.includes(day)),
    start: values.start.trim(),
    end: values.end.trim(),
    memo: values.memo.trim(),
  };
}

// One request entry per weekday, using only the fields accepted by BusyIntervalIn.
export function toBusyIntervalInputs({ label, days, start, end }) {
  return days.map((day) => ({ label, day, start, end }));
}

export function expandPersonalSchedules(schedules) {
  return schedules.flatMap((schedule) => {
    const type = personalScheduleTypes[schedule.type] ?? personalScheduleTypes.other;
    return toBusyIntervalInputs(schedule).map((interval) => ({
      ...interval,
      id: schedule.id + '-' + interval.day,
      scheduleId: schedule.id,
      hue: type.hue,
      typeLabel: type.label,
    }));
  });
}

export function describeScheduleDays(schedule) {
  return schedule.days.map((day) => dayLabels[day]).join(', ');
}

export function validatePersonalSchedule(schedule, otherBlockCount) {
  const errors = {};
  if (!schedule.label) errors.label = '일정 이름을 입력해 주세요.';
  else if ([...schedule.label].length > 50) errors.label = '일정 이름은 50자 이하로 입력해 주세요.';
  if (!schedule.days.length) errors.days = '요일을 하나 이상 선택해 주세요.';
  Object.assign(errors, validateTimeRange(schedule));
  if (otherBlockCount + schedule.days.length > maxBusyIntervals) {
    errors.limit = '개인 일정 시간 블록은 최대 ' + maxBusyIntervals + '개까지 등록할 수 있습니다.';
  }
  return errors;
}

export function getPersonalScheduleWarnings(schedule, otherIntervals, courses) {
  const duplicates = new Set();
  const overlapping = new Set();
  const classOverlaps = new Set();
  for (const block of toBusyIntervalInputs(schedule)) {
    for (const other of findBusyIntervalConflicts(block, otherIntervals)) {
      const exact = other.label === block.label && other.start === block.start && other.end === block.end;
      (exact ? duplicates : overlapping).add(dayLabels[block.day]);
    }
    if (findBusyIntervalConflicts(block, courses).length) classOverlaps.add(dayLabels[block.day]);
  }

  return [
    duplicates.size > 0 && [...duplicates].join(', ') + '에 같은 이름과 시간의 개인 일정이 있습니다.',
    overlapping.size > 0 && [...overlapping].join(', ') + '에 기존 개인 일정과 시간이 겹칩니다.',
    classOverlaps.size > 0 && [...classOverlaps].join(', ') + '에 수업시간과 겹칩니다.',
  ].filter(Boolean);
}

export function getWeeklyPersonalMinutes(intervals) {
  let total = 0;
  for (const day of days) {
    const times = intervals.filter((interval) => interval.day === day)
      .map(({ start, end }) => [toMinutes(start), toMinutes(end)])
      .filter(([start, end]) => start < end)
      .sort(([left], [right]) => left - right);
    let endOfUnion = 0;
    for (const [start, end] of times) {
      total += Math.max(0, end - Math.max(start, endOfUnion));
      endOfUnion = Math.max(endOfUnion, end);
    }
  }
  return total;
}

function formatClock(minutes) {
  const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
  const minute = String(minutes % 60).padStart(2, '0');
  return hour + ':' + minute;
}

export const availabilityDescription = '월~금 ' + formatClock(matchingStart) + '–' + formatClock(matchingEnd) + ' · ' + slotMinutes + '분 단위';

export function getPersonalAvailability(courses, intervals) {
  if (!courses.some(({ day, start, end }) => Object.hasOwn(dayLabels, day) && toMinutes(start) < toMinutes(end))) return null;

  const occupiedByDay = new Map(weekdays.map((day) => [day, new Set()]));
  for (const { day, start, end } of [...courses, ...intervals]) {
    const occupied = occupiedByDay.get(day);
    const begin = Math.max(toMinutes(start), matchingStart);
    const finish = Math.min(toMinutes(end), matchingEnd);
    if (!occupied || !(begin < finish)) continue;
    const first = Math.floor((begin - matchingStart) / slotMinutes);
    const last = Math.ceil((finish - matchingStart) / slotMinutes);
    for (let slot = first; slot < last; slot++) occupied.add(slot);
  }

  const daily = weekdays.map((day) => {
    const occupied = occupiedByDay.get(day);
    const ranges = [];
    let firstFree = null;
    for (let slot = 0; slot <= slotsPerDay; slot++) {
      if (slot < slotsPerDay && !occupied.has(slot)) {
        firstFree ??= slot;
      } else if (firstFree !== null) {
        ranges.push({
          start: formatClock(matchingStart + firstFree * slotMinutes),
          end: formatClock(matchingStart + slot * slotMinutes),
        });
        firstFree = null;
      }
    }
    return { day, ranges, minutes: (slotsPerDay - occupied.size) * slotMinutes };
  });

  return { daily, minutes: daily.reduce((total, day) => total + day.minutes, 0) };
}

