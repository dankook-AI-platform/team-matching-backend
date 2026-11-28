import { canManageMockCourse } from './adminCourseService.js';
import { getTimetableReadiness } from './courseProjectService.js';
import { sampleStudents } from './courses.js';
import { buildMockResult, finalizeMockTeams } from './matchingResult.js';

export const runStatusLabels = { queued: '대기', running: '진행 중', done: '작업 완료', failed: '실패', confirmed: '확정' };
export const activeRunStatuses = ['queued', 'running'];

export function getCourseRoster(section, records, readTimetable, getDisplayName) {
  const students = [];
  for (const [id, { enrollments }] of records) {
    if (!enrollments.some(({ section_id }) => section_id === section.id)) continue;
    students.push({
      id,
      name: getDisplayName(id) ?? sampleStudents.get(id)?.name ?? '시연 학생',
      ...getTimetableReadiness(readTimetable(id), section.course_name),
    });
  }
  return students;
}

export function getMatchingTargets(project, roster, applications) {
  const recruit = project.matching_type === 'recruit';
  const appliedIds = new Set(applications.filter(({ project_id }) => project_id === project.id).map(({ user_id }) => user_id));
  return roster.map((student) => {
    const applied = appliedIds.has(student.id);
    const included = recruit ? applied : student.eligible;
    const reasons = recruit ? (applied ? [] : ['미신청']) : [
      !student.hasTimetable ? '시간표 미등록' : !student.hasCourse ? '해당 과목 미등록' : null,
      student.shareConsent ? null : '공유 미동의',
    ].filter(Boolean);
    return { ...student, applied, included, reasons };
  });
}

function error(code, message) {
  return { error: { code, message } };
}

export function getManagedProject({ user, sectionId, projectId, managers, projects }) {
  const project = projects.find(({ id, section_id }) => id === projectId && section_id === sectionId);
  if (!project) return error('NOT_FOUND', '팀플을 찾을 수 없습니다.');
  if (!canManageMockCourse(user, sectionId, managers) || project.owner_id !== user?.email) {
    return error('FORBIDDEN', '이 팀플을 관리할 권한이 없습니다.');
  }
  return { project };
}

export function createMatchingRun({ project, runs, targets, scenario, now = new Date() }) {
  if (project.status === 'confirmed') return error('ALREADY_CONFIRMED', '이미 확정된 팀플입니다.');
  if (runs.some(({ project_id, status }) => project_id === project.id && activeRunStatuses.includes(status))) {
    return error('RUN_ACTIVE', '이미 진행 중인 매칭이 있습니다.');
  }
  if (!['recruit', 'auto'].includes(project.matching_type) || !['open', 'closed'].includes(project.status)) {
    return error('INVALID_PROJECT', '팀플 유형이나 현재 상태를 확인해 주세요.');
  }
  const participants = targets.filter(({ included }) => included);
  if (participants.length < 2) return error('NOT_ENOUGH_PARTICIPANTS', '매칭 대상 학생이 2명 이상이어야 합니다.');
  const { team_size, min_meeting_minutes } = project;
  if (!Number.isInteger(team_size) || team_size < 2 || team_size > 20 ||
      !Number.isInteger(min_meeting_minutes) || min_meeting_minutes < 30 || min_meeting_minutes > 240) {
    return error('VALIDATION_ERROR', '최대 팀 인원은 2~20명, 최소 회의시간은 30~240분이어야 합니다.');
  }
  if (!['success', 'run-failure', 'result-failure'].includes(scenario)) {
    return error('VALIDATION_ERROR', '올바른 시연 시나리오를 선택해 주세요.');
  }
  return {
    run: {
      id: Math.max(0, ...runs.map(({ id }) => id)) + 1,
      project_id: project.id,
      matching_type: project.matching_type,
      status: 'queued',
      started_at: now.toISOString(),
      conditions: { team_size, min_meeting_minutes },
      participants: participants.map(({ id, name, hasTimetable }) => ({
        user_id: id, display_name: name, has_timetable: hasTimetable,
      })),
      excluded: targets.filter(({ included }) => !included).map(({ id, name, reasons }) => ({
        user_id: id, display_name: name, reasons,
      })),
      teams: null, error_message: null,
    },
  };
}

export function completeMatchingRun(run, scenario) {
  if (run.status !== 'running') return run;
  if (scenario === 'run-failure') return { ...run, status: 'failed', error_message: '시연용 매칭 실행 오류가 발생했습니다.' };
  try {
    if (scenario === 'result-failure') throw new Error('Mock result unavailable');
    return { ...run, status: 'done', teams: buildMockResult(run.participants, run.conditions) };
  } catch {
    return { ...run, status: 'failed', error_message: '시연용 팀 편성 결과를 생성하지 못했습니다.' };
  }
}

export function confirmMatchingRun({ project, runId, runs, teams, now = new Date() }) {
  const run = runs.find(({ id, project_id }) => id === runId && project_id === project.id);
  if (!run) return error('NOT_FOUND', '이 팀플의 매칭 작업을 찾을 수 없습니다.');
  if (project.status === 'confirmed') return error('ALREADY_CONFIRMED', '이미 확정된 팀플입니다.');
  if (run.status !== 'done' || !run.teams?.length) return error('RUN_NOT_DONE', '결과가 생성된 작업만 확정할 수 있습니다.');
  if (runs.some(({ project_id, status }) => project_id === project.id && activeRunStatuses.includes(status))) {
    return error('RUN_ACTIVE', '진행 중인 매칭이 끝난 뒤 확정할 수 있습니다.');
  }
  return {
    run: { ...run, status: 'confirmed', confirmed_at: now.toISOString() },
    teams: finalizeMockTeams(run, Math.max(0, ...teams.map(({ id }) => id)) + 1),
  };
}
