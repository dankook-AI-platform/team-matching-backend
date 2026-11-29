// 이름은 예전 그대로지만 실제 데이터다: 수업·분반을 백엔드(/sections)에서 읽고, 초대 코드로 참여하고, 관리자는 개설한다.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { readCache, writeCache } from '../api/cache';
import { api } from '../api/client';
import { useMockAuth } from '../app/MockAuthProvider';
import { normalizeCourseName } from './courseProjectService';
import { useMockTimetable } from './MockTimetableProvider';

const CourseMembershipContext = createContext(null);

// 화면은 주소의 :sectionId(문자열)와 비교하므로 id를 문자열로 둔다.
export const toSection = (section) => ({ ...section, id: String(section.id) });

export function useMockCourseRecords() {
  return useContext(CourseMembershipContext);
}

// 시간표 블록은 과목명이 같은, 참여한 분반에 자동으로 연결된다.
function linkEntries(entries, joinedSections) {
  return entries.flatMap((entry) => {
    const section = joinedSections.find(({ course_name }) => normalizeCourseName(course_name) === normalizeCourseName(entry.course_name));
    return section ? [{ entry_id: entry.id, section_id: section.id }] : [];
  });
}

export function useMockCourseMembership() {
  const { sections, reload, leaveCourse } = useMockCourseRecords();
  const { timetable } = useMockTimetable();
  const joinedSections = sections.filter(({ is_owner }) => !is_owner);

  async function verifyInvite(rawCode) {
    const code = rawCode.trim();
    if (!code) return { success: false, error: { code: 'INVITE_REQUIRED', message: '초대 코드를 입력해 주세요.' } };
    const response = await api('GET', '/sections/invites/' + encodeURIComponent(code));
    return response.success ? { success: true, data: { section: toSection(response.data) } } : response;
  }

  return {
    sections,
    joinedSections,
    enrollments: joinedSections.map(({ id }) => ({ section_id: id })),
    sectionLinks: linkEntries(timetable.entries, joinedSections),
    verifyInvite,
    leaveCourse,
    async joinCourse(code) {
      const response = await api('POST', '/sections/join', { code: code.trim() });
      if (!response.success) return response;
      await reload();
      return { success: true, data: { section: toSection(response.data) } };
    },
  };
}

const blankToNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

export default function MockCourseMembershipProvider({ children }) {
  const { user } = useMockAuth();
  const [sections, setSections] = useState(null); // null: 아직 못 읽음

  const reload = useCallback(async () => {
    const response = await api('GET', '/sections');
    if (!response.success) return;
    const next = response.data.map(toSection);
    setSections(next);
    if (user) writeCache(user.id, 'sections', next);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSections([]);
      return;
    }
    setSections(readCache(user.id, 'sections') ?? null); // 캐시가 있으면 바로 그린다
    reload().then(() => setSections((current) => current ?? []));
  }, [user, reload]);

  async function createCourse(values) {
    const response = await api('POST', '/sections', {
      course_name: values.course_name?.trim(),
      section_number: values.section_number?.trim(),
      semester: (values.academic_year ?? '').trim() + '-' + values.term,
      instructor: blankToNull(values.instructor),
      day: blankToNull(values.day),
      start: blankToNull(values.start),
      end: blankToNull(values.end),
      room: blankToNull(values.room),
      description: blankToNull(values.description),
    });
    if (!response.success) return { error: response.error.message };
    await reload();
    return { section: toSection(response.data) };
  }

  // 수업 나가기·삭제·수강생 내보내기: 성공하면 수업 목록을 다시 읽고, 팀플 목록은 그에 맞춰 따라 갱신된다
  async function sectionChange(method, path) {
    const response = await api(method, path);
    if (response.success) await reload();
    return response;
  }

  const value = {
    sections: sections ?? [],
    loaded: sections !== null,
    reload,
    createCourse,
    leaveCourse: (sectionId) => sectionChange('DELETE', '/sections/' + sectionId + '/membership'),
    deleteCourse: (sectionId) => sectionChange('DELETE', '/sections/' + sectionId),
    async reissueInvite(sectionId, expiresInDays) {
      const response = await api('POST', '/sections/' + sectionId + '/invite-code', { expires_in_days: expiresInDays || null });
      if (response.success) await reload();
      return response;
    },
    removeStudent: (sectionId, userId) => sectionChange('DELETE', '/sections/' + sectionId + '/students/' + encodeURIComponent(userId)),
  };

  return (
    <CourseMembershipContext.Provider value={value}>
      {children}
    </CourseMembershipContext.Provider>
  );
}
