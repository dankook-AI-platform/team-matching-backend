import { mockCourseInvites, mockSections } from './courses.js';

function failure(code, message) {
  return { success: false, error: { code, message } };
}

export function verifyMockCourseInvite(rawCode, enrollments, sections = mockSections, invites = mockCourseInvites) {
  const code = rawCode.trim();
  if (!code) return failure('INVITE_REQUIRED', '초대 코드를 입력해 주세요.');

  const sectionId = invites.get(code);
  if (!sectionId) return failure('INVITE_NOT_FOUND', '올바르지 않은 초대 코드입니다. 전달받은 코드를 확인해 주세요.');

  const section = sections.find(({ id }) => id === sectionId);
  if (!section) return failure('SECTION_UNAVAILABLE', '현재 이 코드로 참여할 수 있는 수업이 없습니다.');
  if (enrollments.some(({ section_id }) => section_id === sectionId)) {
    return failure('ALREADY_JOINED', '이미 참여한 수업·분반입니다. 내 수업에서 확인해 주세요.');
  }

  return { success: true, data: { section } };
}

export function canLinkTimetableEntry(entry, section, sectionLinks) {
  return Boolean(entry
    && entry.course_name?.trim() === section.course_name
    && !sectionLinks.some(({ entry_id }) => entry_id === entry.id));
}

export function reconcileTimetableLinks(membership, entries, sections) {
  if (!membership.sectionLinks.length) return membership;
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const sectionsById = new Map(sections.map((section) => [section.id, section]));
  const sectionLinks = membership.sectionLinks.filter(({ entry_id, section_id }) => {
    const entry = entriesById.get(entry_id);
    const section = sectionsById.get(section_id);
    return entry && section && entry.course_name.trim() === section.course_name;
  });
  return sectionLinks.length === membership.sectionLinks.length ? membership : { ...membership, sectionLinks };
}

export function addMockCourseEnrollment(current, section, entryToLink) {
  if (current.enrollments.some(({ section_id }) => section_id === section.id)) return current;

  const sectionLinks = canLinkTimetableEntry(entryToLink, section, current.sectionLinks)
    ? [...current.sectionLinks, { entry_id: entryToLink.id, section_id: section.id }]
    : current.sectionLinks;
  return {
    enrollments: [...current.enrollments, { section_id: section.id }],
    sectionLinks,
  };
}
