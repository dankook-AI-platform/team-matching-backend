export function expectedTeamSizes(count, max) {
  if (count < 2 || !Number.isInteger(max) || max < 2 || max > 20) return [];
  const teamCount = Math.ceil(count / max);
  return Array.from({ length: teamCount }, (_, index) => Math.floor(count / teamCount) + (index < count % teamCount ? 1 : 0));
}

export function summarizeMatchingResult(run) {
  const teams = run.teams ?? [];
  const assignedIds = new Set(teams.flatMap(({ members }) => members.map(({ user_id }) => user_id)));
  const unassigned = run.participants.filter(({ user_id }) => !assignedIds.has(user_id));
  const qualifying = teams.filter(({ meeting_slots }) => meeting_slots.length > 0).length;
  const averageMinutes = teams.length
    ? Math.round(teams.reduce((sum, { weekly_common_minutes }) => sum + weekly_common_minutes, 0) / teams.length)
    : 0;
  return { teams, assigned: assignedIds.size, unassigned, qualifying, averageMinutes };
}
