import { useMockCourseRecords } from './MockCourseMembershipProvider';
import { useMockProjectData } from './MockProjectParticipationProvider';
import { getProjectOperations, getSectionProjects } from './courseProjectService';

/** 관리자 화면: 내가 연 분반마다 수강생·팀플·매칭 실행을 묶는다. */
export function useManagedMockCourses() {
  const { sections, createCourse, deleteCourse, removeStudent, reissueInvite } = useMockCourseRecords();
  const { projects, applications, createProject, runs, rosters } = useMockProjectData();

  const courses = sections.filter(({ is_owner }) => is_owner).map((section) => {
    const students = rosters.get(section.id) ?? [];
    const eligibleCount = students.filter(({ eligible }) => eligible).length;
    const sectionProjects = getSectionProjects(section.id, projects).filter(({ is_owner }) => is_owner)
      .map((project) => ({
        ...project,
        ...getProjectOperations(project, applications, runs),
        eligibleCount,
        runs: runs.filter(({ project_id }) => project_id === project.id),
      }));
    return {
      section,
      students,
      projects: sectionProjects,
      inviteCode: section.invite_code,
      timetableCount: students.filter(({ hasTimetable }) => hasTimetable).length,
      consentCount: students.filter(({ shareConsent }) => shareConsent).length,
      eligibleCount,
      ongoingCount: sectionProjects.filter(({ isConfirmed }) => !isConfirmed).length,
    };
  });

  return { courses, createCourse, createProject, deleteCourse, removeStudent, reissueInvite };
}
