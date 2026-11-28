import { useMockAuth } from '../app/MockAuthProvider';
import { canManageMockCourse } from './adminCourseService';
import { getProjectOperations, getSectionProjects } from './courseProjectService';
import { useMockCourseRecords } from './MockCourseMembershipProvider';
import { useMockProjectData } from './MockProjectParticipationProvider';
import { useMockTimetableReader } from './MockTimetableProvider';
import { getCourseRoster } from './matchingService';

export function useManagedMockCourses() {
  const { user, getDisplayName } = useMockAuth();
  const { sections, managers, invites, records, createCourse } = useMockCourseRecords();
  const { projects, applications, createProject, runs } = useMockProjectData();
  const readTimetable = useMockTimetableReader();

  const courses = sections.filter(({ id }) => canManageMockCourse(user, id, managers)).map((section) => {
    const students = getCourseRoster(section, records, readTimetable, getDisplayName);
    const eligibleCount = students.filter(({ eligible }) => eligible).length;
    const sectionProjects = getSectionProjects(section.id, projects).filter(({ owner_id }) => owner_id === user.email)
      .map((project) => ({
        ...project,
        ...getProjectOperations(project, applications, runs),
        eligibleCount,
        runs: runs.filter(({ project_id }) => project_id === project.id),
      }));
    const timetableCount = students.filter(({ hasTimetable }) => hasTimetable).length;
    return {
      section,
      students,
      projects: sectionProjects,
      inviteCode: [...invites].find(([, id]) => id === section.id)?.[0],
      timetableCount,
      consentCount: students.filter(({ shareConsent }) => shareConsent).length,
      eligibleCount,
      ongoingCount: sectionProjects.filter(({ isConfirmed }) => !isConfirmed).length,
    };
  });

  return { courses, createCourse, createProject };
}
