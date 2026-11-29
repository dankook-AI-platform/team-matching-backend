export const runStatusLabels = { queued: '대기', running: '진행 중', done: '작업 완료', failed: '실패', confirmed: '확정' };
export const activeRunStatuses = ['queued', 'running'];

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
