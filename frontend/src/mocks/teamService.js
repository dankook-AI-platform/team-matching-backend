export function getMyTeamStatus(project) {
  if (project.myTeams.length) return 'assigned';
  if (!project.runStatus) {
    if (project.auto ? !project.auto.eligible : !project.applied) return 'excluded';
    return 'not-started';
  }
  if (!project.wasMatchingTarget) return 'excluded';
  if (project.isConfirmed) return 'unassigned';
  if (project.runStatus === 'done') return 'review';
  return project.runStatus;
}

export function getMyTeamSelection(projects, { projectId, teamId }) {
  const related = projects.filter((project) => (
    project.isParticipating || project.applied || project.wasMatchingTarget || Boolean(project.auto)
  ));
  const assigned = related.filter(({ myTeams }) => myTeams.length > 0);
  const options = [...assigned, ...related.filter(({ myTeams }) => !myTeams.length)];

  if (teamId != null) {
    for (const project of assigned) {
      const team = project.myTeams.find(({ id }) => String(id) === teamId);
      if (team) return { options, project, team };
    }
    return { options, denied: true };
  }

  const project = projectId == null ? options[0] : projects.find(({ id }) => String(id) === projectId);
  if (projectId != null && !project) return { options, denied: true };
  if (project && !options.includes(project)) options.push(project);
  return { options, project, team: project?.myTeams[0] };
}

export function getRecommendedSlots(team, minimumMinutes) {
  if (!Array.isArray(team.meeting_slots)) return null;
  return team.meeting_slots.filter(({ minutes }) => minutes >= minimumMinutes).slice(0, 5);
}

export function getMeetingAvailability(team, slots) {
  if (!slots) return 'unavailable';
  if (slots.length) return 'recommended';
  if (team.weekly_common_minutes === 0) return 'no-common-time';
  return team.weekly_common_minutes > 0 ? 'below-minimum' : 'unavailable';
}

export function getCommonTimeEntries(team, slots) {
  return team.common_windows?.map((window) => {
    const recommended = slots?.some(({ day, start, end }) => (
      day === window.day && start === window.start && end === window.end
    )) ?? false;
    return {
      ...window, id: window.day + window.start, recommended,
      course_name: recommended ? '추천 회의시간' : '공통 가능',
    };
  });
}
