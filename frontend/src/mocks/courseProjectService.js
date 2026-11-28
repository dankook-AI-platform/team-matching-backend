import { mockSections } from './courses.js';
import { isRecruitmentOpen } from '../projects/projectStatus.js';
import { mockApplications, mockProjects } from './projects.js';
import { mockMatchingRuns, mockTeams } from './matchingFixtures.js';

export function getCourseAccess(sectionId, joinedSections, sections = mockSections) {
  const section = sections.find(({ id }) => id === sectionId);
  if (!section) return { error: 'not-found' };
  if (!joinedSections.some(({ id }) => id === sectionId)) return { error: 'not-joined' };
  return { section };
}

export function getSectionProjects(sectionId, projects = mockProjects) {
  return projects.filter(({ section_id }) => section_id === sectionId);
}

function projectError(code, message) {
  return { success: false, error: { code, message } };
}

export function getJoinedProject(projectId, joinedSections, projects = mockProjects) {
  if (!/^[1-9]\d*$/.test(projectId) || !Number.isSafeInteger(Number(projectId))) {
    return projectError('VALIDATION_ERROR', '팀플 식별자가 올바르지 않습니다.');
  }
  const project = projects.find(({ id }) => String(id) === projectId);
  if (!project) return projectError('NOT_FOUND', '팀플을 찾을 수 없습니다.');
  const section = joinedSections.find(({ id }) => id === project.section_id);
  if (!section) return projectError('FORBIDDEN', '소속 수업·분반에 참여한 학생만 이 팀플을 볼 수 있습니다.');
  return { success: true, data: { project, section } };
}

export function applyForMockProject({ user, joinedSections, projectId, sessionApplications, now, projects }) {
  if (!user) return projectError('UNAUTHORIZED', '로그인이 필요합니다.');
  const result = getJoinedProject(projectId, joinedSections, projects);
  if (!result.success) return result;
  const { project } = result.data;
  if (project.matching_type !== 'recruit') return projectError('NOT_RECRUIT', '자동형 팀플은 대상 조건을 충족하면 매칭에 포함됩니다.');
  if (!isRecruitmentOpen(project, now)) return projectError('RECRUIT_CLOSED', '모집이 마감되었습니다.');

  const userKey = user.email;
  const exists = sessionApplications.some(({ user_id, project_id }) => user_id === userKey && project_id === project.id);
  if (exists) return projectError('ALREADY_JOINED', '이미 신청한 팀플입니다.');
  return { success: true, data: { user_id: userKey, project_id: project.id } };
}

export function normalizeCourseName(name) {
  return name.replaceAll(' ', '').toLowerCase();
}

export function getTimetableReadiness(timetable, courseName) {
  const hasTimetable = timetable.entries.length > 0;
  const shareConsent = timetable.share_consent === true;
  const normalized = normalizeCourseName(courseName);
  const hasCourse = timetable.entries.some(({ course_name }) => normalizeCourseName(course_name) === normalized);
  return { hasTimetable, shareConsent, hasCourse, eligible: hasCourse && shareConsent };
}

export function getProjectOperations(project, applications, matchingRuns = mockMatchingRuns) {
  const runs = matchingRuns.filter(({ project_id }) => project_id === project.id);
  const latestRun = runs.reduce((latest, run) => !latest || run.id > latest.id ? run : latest, null);
  const confirmedRun = runs.find(({ status }) => status === 'confirmed');
  const currentRun = confirmedRun ?? latestRun;
  return {
    runId: currentRun?.id,
    runStatus: currentRun?.status,
    confirmedRunId: confirmedRun?.id,
    isConfirmed: project.status === 'confirmed' && Boolean(confirmedRun),
    autoTargetCount: project.matching_type === 'auto' ? currentRun?.participants.length : undefined,
    applicant_count: applications.filter(({ project_id }) => project_id === project.id).length,
  };
}

export function getStudentCourseProjects({
  sections, user, timetable, sessionApplications = mockApplications, projects, runs = mockMatchingRuns, teams = mockTeams,
}) {
  const appliedIds = new Set(sessionApplications.filter(({ user_id }) => user_id === user.email).map(({ project_id }) => project_id));

  return sections.flatMap((section) => getSectionProjects(section.id, projects).map((project) => {
    const operations = getProjectOperations(project, sessionApplications, runs);
    const { runId, confirmedRunId, isConfirmed, autoTargetCount } = operations;
    const myTeams = isConfirmed ? teams.filter((team) => (
      team.project_id === project.id && team.matching_run_id === confirmedRunId
      && team.members.some(({ user_id }) => user_id === user.email)
    )) : [];
    const applied = appliedIds.has(project.id);
    const wasTarget = runs.find(({ id }) => id === runId)?.participants.some(({ user_id }) => user_id === user.email) ?? false;
    const auto = project.matching_type === 'auto' ? {
      targetCount: autoTargetCount,
      wasTarget,
      ...getTimetableReadiness(timetable, section.course_name),
    } : null;
    const participatesInMatching = auto ? !isConfirmed && (runId ? wasTarget : auto.eligible) : applied;

    return {
      ...project,
      ...operations,
      section,
      course_name: section.course_name,
      myTeams,
      applied,
      wasMatchingTarget: wasTarget,
      auto,
      isParticipating: myTeams.length > 0 || participatesInMatching,
    };
  }));
}
