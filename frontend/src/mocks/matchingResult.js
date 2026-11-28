import { toMinutes, weekdays } from '../components/timetableLayout.js';

// 시연용 팀 공통시간 예시. 개별 시간표나 개인 일정을 계산에 사용하지 않는다.
const exampleWindows = [
  [{ day: 'WED', start: '16:00', end: '17:30' }, { day: 'FRI', start: '12:30', end: '13:30' }],
  [{ day: 'TUE', start: '10:30', end: '11:00' }, { day: 'THU', start: '15:00', end: '15:30' }],
  [],
];

export function expectedTeamSizes(count, max) {
  if (count < 2 || !Number.isInteger(max) || max < 2 || max > 20) return [];
  const teamCount = Math.ceil(count / max);
  return Array.from({ length: teamCount }, (_, index) => Math.floor(count / teamCount) + (index < count % teamCount ? 1 : 0));
}

export function buildMockResult(participants, { team_size, min_meeting_minutes }, windowOrder) {
  let offset = 0;
  return expectedTeamSizes(participants.length, team_size).map((size, index) => {
    const members = participants.slice(offset, offset + size);
    offset += size;
    const windows = exampleWindows[windowOrder?.[index] ?? index % exampleWindows.length];
    const common_windows = windows.map((window) => ({ ...window, minutes: toMinutes(window.end) - toMinutes(window.start) }));
    const meeting_slots = common_windows.filter(({ minutes }) => minutes >= min_meeting_minutes)
      .sort((a, b) => b.minutes - a.minutes || weekdays.indexOf(a.day) - weekdays.indexOf(b.day) || a.start.localeCompare(b.start))
      .slice(0, 5);
    return {
      number: index + 1, members, common_windows, meeting_slots,
      weekly_common_minutes: common_windows.reduce((total, item) => total + item.minutes, 0),
    };
  });
}

export function finalizeMockTeams(run, nextId) {
  return run.teams.map((team, index) => ({
    ...team, id: nextId + index, project_id: run.project_id, matching_run_id: run.id,
  }));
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
