import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useMockAuth } from '../app/MockAuthProvider';
import { createMockCourse } from './adminCourseService';
import { initialCourseMemberships, mockCourseInvites, mockCourseManagers, mockSections } from './courses';
import { addMockCourseEnrollment, reconcileTimetableLinks, verifyMockCourseInvite } from './courseInviteService';
import { useMockTimetableReader } from './MockTimetableProvider';

const CourseMembershipContext = createContext(null);
const emptyMembership = { enrollments: [], sectionLinks: [] };

export function useMockCourseRecords() {
  return useContext(CourseMembershipContext);
}

export function useMockCourseMembership() {
  const { user } = useMockAuth();
  const { records, commit, sections, invites } = useMockCourseRecords();
  const readTimetable = useMockTimetableReader();
  const membership = reconcileTimetableLinks(records.get(user.email) ?? emptyMembership, readTimetable(user.email).entries, sections);
  const joinedIds = new Set(membership.enrollments.map(({ section_id }) => section_id));
  const verifyInvite = (code) => verifyMockCourseInvite(code, membership.enrollments, sections, invites);

  return {
    ...membership,
    sections,
    joinedSections: sections.filter(({ id }) => joinedIds.has(id)),
    verifyInvite,
    joinCourse(code, entryToLink) {
      const result = verifyInvite(code);
      if (result.success) {
        commit(user.email, result.data.section, entryToLink);
      }
      return result;
    },
  };
}

export default function MockCourseMembershipProvider({ children }) {
  const { user } = useMockAuth();
  const [records, setRecords] = useState(initialCourseMemberships);
  const [catalog, setCatalog] = useState({ sections: mockSections, invites: mockCourseInvites, managers: mockCourseManagers });
  const currentCatalog = useRef(catalog);
  const readTimetable = useMockTimetableReader();

  useEffect(() => {
    setRecords((previous) => {
      let next = previous;
      for (const [email, membership] of previous) {
        if (!membership.sectionLinks.length) continue;
        const updated = reconcileTimetableLinks(membership, readTimetable(email).entries, catalog.sections);
        if (updated !== membership) {
          if (next === previous) next = new Map(previous);
          next.set(email, updated);
        }
      }
      return next;
    });
  }, [readTimetable, catalog.sections]);

  function commit(email, section, entryToLink) {
    setRecords((previous) => {
      const current = previous.get(email) ?? emptyMembership;
      const entries = readTimetable(email).entries;
      const linkedEntry = entries.find(({ id }) => id === entryToLink?.id);
      const activeMembership = reconcileTimetableLinks(current, entries, catalog.sections);
      const next = addMockCourseEnrollment(activeMembership, section, linkedEntry);
      return next === current ? previous : new Map(previous).set(email, next);
    });
  }

  function createCourse(values) {
    const result = createMockCourse(user, values, currentCatalog.current);
    if (result.section) {
      currentCatalog.current = result.catalog;
      setCatalog(result.catalog);
    }
    return result;
  }

  return (
    <CourseMembershipContext.Provider value={{ ...catalog, records, commit, createCourse }}>
      {children}
    </CourseMembershipContext.Provider>
  );
}
