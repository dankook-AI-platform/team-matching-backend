import { dayLabels, toMinutes } from '../components/timetableLayout.js';

export const maxTimetableEntries = 100;

export function normalizeCourse(entry) {
  return {
    course_name: (entry.course_name ?? '').trim(),
    day: entry.day ?? '',
    start: (entry.start ?? '').trim(),
    end: (entry.end ?? '').trim(),
    room: (entry.room ?? '').trim() || null,
  };
}

export function createReviewDraft(entries) {
  return entries.map((original, index) => ({
    ...normalizeCourse(original),
    id: index + 1,
    original,
    reviewed: false,
  }));
}

export function validateTimeRange(entry) {
  const errors = {};
  if (!entry.start) errors.start = '시작 시간을 입력해 주세요.';
  else if (!Number.isFinite(toMinutes(entry.start))) errors.start = '시작 시간을 HH:MM 형식으로 입력해 주세요.';
  if (!entry.end) errors.end = '종료 시간을 입력해 주세요.';
  else if (!Number.isFinite(toMinutes(entry.end))) errors.end = '종료 시간을 HH:MM 형식으로 입력해 주세요.';
  else if (toMinutes(entry.end) <= toMinutes(entry.start)) errors.end = '종료 시간은 시작 시간보다 늦어야 합니다.';
  return errors;
}

export function validateCourse(entry) {
  const errors = {};
  if (!entry.course_name) errors.course_name = '과목명을 입력해 주세요.';
  else if ([...entry.course_name].length > 100) errors.course_name = '과목명은 100자 이하로 입력해 주세요.';
  if (!Object.hasOwn(dayLabels, entry.day)) errors.day = '요일을 선택해 주세요.';
  Object.assign(errors, validateTimeRange(entry));
  if (entry.room && [...entry.room].length > 100) errors.room = '강의실은 100자 이하로 입력해 주세요.';
  return errors;
}

function rangesOverlap(start, end, otherStart, otherEnd) {
  return start < end && otherStart < otherEnd && start < otherEnd && otherStart < end;
}

export function findBusyIntervalConflicts(entry, intervals) {
  if (!entry) return [];
  const start = toMinutes(entry.start);
  const end = toMinutes(entry.end);
  return intervals.filter((interval) =>
    interval.day === entry.day && rangesOverlap(start, end, toMinutes(interval.start), toMinutes(interval.end)));
}

export function findCourseConflict(entry, entries, editingId) {
  const start = toMinutes(entry.start);
  const end = toMinutes(entry.end);
  if (!Object.hasOwn(dayLabels, entry.day) || !(start < end)) return '';

  let overlaps = false;
  for (const other of entries) {
    if (other.id === editingId || other.day !== entry.day) continue;
    const otherStart = toMinutes(other.start);
    const otherEnd = toMinutes(other.end);
    if (!(otherStart < otherEnd)) continue;
    if (entry.course_name && entry.course_name === other.course_name && start === otherStart && end === otherEnd) {
      return '동일한 과목의 같은 시간 블록이 이미 등록되어 있습니다.';
    }
    if (rangesOverlap(start, end, otherStart, otherEnd)) overlaps = true;
  }
  return overlaps ? '같은 요일에 시간이 겹치는 수업이 있습니다.' : '';
}

export function inspectReviewDraft(entries) {
  return entries.map((entry) => {
    const fields = Object.values(validateCourse(entry));
    const conflict = findCourseConflict(entry, entries, entry.id);
    const unconfirmed = Boolean(entry.original?.needs_review && !entry.reviewed);
    return {
      entry,
      fields,
      conflict,
      unconfirmed,
      needsAttention: Boolean(fields.length || conflict || unconfirmed),
    };
  });
}

export function summarizeTimetable(entries) {
  return {
    courses: new Set(entries.map(({ course_name }) => course_name).filter(Boolean)).size,
    blocks: entries.length,
  };
}

export function createTimetablePayload(entries, semester, shareConsent) {
  const term = semester?.trim();
  return {
    semester: term && [...term].length <= 20 ? term : null,
    share_consent: shareConsent ?? false,
    entries: entries.map(normalizeCourse),
  };
}
