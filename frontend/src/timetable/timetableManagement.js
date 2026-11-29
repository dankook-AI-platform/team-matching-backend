import { dayLabels, toMinutes } from '../components/timetableLayout.js';
import { summarizeTimetable } from './timetableValidation.js';

const days = Object.keys(dayLabels);

export function groupTimetableCourses(entries) {
  const courses = new Map();
  for (const entry of entries) {
    const name = entry.course_name;
    if (!courses.has(name)) courses.set(name, []);
    courses.get(name).push(entry);
  }

  return Array.from(courses, ([name, blocks]) => ({
    name,
    blocks: blocks.sort((first, second) =>
      days.indexOf(first.day) - days.indexOf(second.day) || (first.start ?? '').localeCompare(second.start ?? '')),
  }));
}

export function summarizeManagedTimetable(entries) {
  let minutes = 0;
  let untimed = 0;
  for (const entry of entries) {
    const start = toMinutes(entry.start);
    const end = toMinutes(entry.end);
    if (Object.hasOwn(dayLabels, entry.day) && start < end) minutes += end - start;
    else untimed++;
  }
  return { ...summarizeTimetable(entries), minutes, untimed };
}

export function createParticipationLookup({ sections, enrollments, sectionLinks }) {
  const sectionsById = new Map(sections.map((section) => [section.id, section]));
  const joinedIds = new Set(enrollments.map(({ section_id }) => section_id));
  const linkedIds = new Map(sectionLinks.map(({ entry_id, section_id }) => [entry_id, section_id]));

  return (entry) => {
    const section = sectionsById.get(linkedIds.get(entry.id));
    return { section, joined: Boolean(section && joinedIds.has(section.id)) };
  };
}

export function getParticipationLabel({ section, joined }) {
  if (joined) return '참여 중';
  return section ? '미참여' : '연결된 분반 없음';
}

export function describeSection(section) {
  return section ? section.course_name + ' ' + section.section_number + '분반' : '미연결';
}

export function getCourseDestination(entry, { section, joined }) {
  if (joined) return { to: '/courses/' + section.id };
  return {
    to: '/courses/join',
    state: { timetableEntryId: entry.id, courseName: entry.course_name, sectionNumber: section?.section_number },
  };
}
