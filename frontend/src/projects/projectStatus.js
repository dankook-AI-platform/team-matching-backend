export const matchingTypeLabels = { recruit: '모집형', auto: '자동형' };

const matchingProgress = {
  queued: { label: '매칭 대기' },
  running: { label: '매칭 진행 중', tone: 'active' },
  done: { label: '관리자 확정 대기', tone: 'pending' },
  failed: { label: '매칭 실패', tone: 'danger' },
};

export function isRecruitmentOpen(project, now = Date.now()) {
  return project.matching_type === 'recruit' && project.status === 'open'
    && (!project.deadline || Date.parse(project.deadline) >= now);
}

export function getProjectProgress(project, now = Date.now()) {
  if (project.isConfirmed) return { label: '매칭 완료', tone: 'active' };
  if (matchingProgress[project.runStatus]) return matchingProgress[project.runStatus];
  if (project.matching_type === 'auto') return matchingProgress.queued;
  return isRecruitmentOpen(project, now)
    ? { label: '모집 중', tone: 'active' }
    : { label: '모집 마감' };
}

export function getMyProjectStage(project) {
  if (project.myTeams.length) return 'assigned';
  if (project.isConfirmed) return 'unassigned';
  if (project.runStatus === 'done') return 'review';
  if (project.runStatus === 'running' || project.runStatus === 'failed') return project.runStatus;
  return 'waiting';
}

export function getProjectStep(project) {
  if (project.isConfirmed) return 4;
  if (project.runStatus === 'done') return 3;
  if (project.runStatus || project.status === 'closed' ||
    (project.matching_type === 'recruit' && !isRecruitmentOpen(project))) return 2;
  return 1;
}

export function getMyParticipationLabel(project) {
  if (!project.auto) return project.applied ? '신청 완료' : '미신청';
  if (project.runStatus) return project.auto.wasTarget ? '실행 당시 매칭 대상' : '실행 당시 대상 아님';
  return project.auto.eligible ? '매칭 대상 조건 충족' : '매칭 대상 조건 미충족';
}
