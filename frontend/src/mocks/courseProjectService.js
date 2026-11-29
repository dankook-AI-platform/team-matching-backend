// 서버에서 받은 분반·팀플을 화면용으로 가공하는 순수 함수들.

export function getCourseAccess(sectionId, joinedSections, sections) {
  const section = sections.find(({ id }) => id === sectionId);
  if (!section) return { error: 'not-found' };
  if (!joinedSections.some(({ id }) => id === sectionId)) return { error: 'not-joined' };
  return { section };
}

export function getSectionProjects(sectionId, projects) {
  return projects.filter(({ section_id }) => section_id === sectionId);
}

function projectError(code, message) {
  return { success: false, error: { code, message } };
}

export function getJoinedProject(projectId, joinedSections, projects) {
  if (!/^[1-9]\d*$/.test(projectId) || !Number.isSafeInteger(Number(projectId))) {
    return projectError('VALIDATION_ERROR', '팀플 식별자가 올바르지 않습니다.');
  }
  const project = projects.find(({ id }) => String(id) === projectId);
  if (!project) return projectError('NOT_FOUND', '팀플을 찾을 수 없습니다.');
  const section = joinedSections.find(({ id }) => id === project.section_id);
  if (!section) return projectError('FORBIDDEN', '소속 수업·분반에 참여한 학생만 이 팀플을 볼 수 있습니다.');
  return { success: true, data: { project, section } };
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

/** 관리자 화면: 매칭 실행 기록(runs)으로 팀플 진행 상태를 계산한다. */
export function getProjectOperations(project, applications, matchingRuns) {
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

/** 학생 화면: 서버가 준 내 기준 팀플 상태(run_status, was_target 등)와 내 팀으로 화면용 팀플을 만든다. */
export function toStudentProject({ project, section, timetable, teams, userId }) {
  const isConfirmed = project.status === 'confirmed' && project.confirmed_run_id != null;
  const myTeams = isConfirmed ? teams.filter((team) => (
    team.project_id === project.id && team.members.some(({ user_id }) => user_id === userId)
  )) : [];
  const wasTarget = project.was_target;
  const auto = project.matching_type === 'auto' ? {
    targetCount: project.target_count ?? undefined,
    wasTarget,
    ...getTimetableReadiness(timetable, section.course_name),
  } : null;
  const participatesInMatching = auto ? !isConfirmed && (project.run_id ? wasTarget : auto.eligible) : project.joined;

  return {
    ...project,
    runId: project.run_id ?? undefined,
    runStatus: project.run_status ?? undefined,
    confirmedRunId: project.confirmed_run_id ?? undefined,
    isConfirmed,
    autoTargetCount: auto?.targetCount,
    section,
    course_name: section.course_name,
    myTeams,
    applied: project.joined,
    wasMatchingTarget: wasTarget,
    auto,
    isParticipating: myTeams.length > 0 || participatesInMatching,
  };
}
