import { mockAccount } from './auth.js';
import { sampleStudents } from './courses.js';
import { buildMockResult, finalizeMockTeams } from './matchingResult.js';
import { mockApplications, mockProjects, sampleStudentId } from './projects.js';

const demo = mockAccount.email;
const sampleIds = [...sampleStudents.keys()];

function participant(user_id) {
  const sample = sampleStudents.get(user_id);
  return {
    user_id,
    display_name: user_id === demo ? mockAccount.name : sample.name,
    has_timetable: user_id === demo || sample.timetable.entries.length > 0,
  };
}

function fixture(id, project_id, status, ids, started_at, windowOrder) {
  const { matching_type, team_size, min_meeting_minutes } = mockProjects.find((project) => project.id === project_id);
  const participants = ids.map(participant);
  const conditions = { team_size, min_meeting_minutes };
  const resultReady = status === 'done' || status === 'confirmed';
  return {
    id, project_id, status, matching_type, participants, conditions, started_at,
    excluded: null,
    teams: resultReady ? buildMockResult(participants, conditions, windowOrder) : null,
    error_message: null,
  };
}

const applicants = (id) => mockApplications.filter(({ project_id }) => project_id === id).map(({ user_id }) => user_id);

export const mockMatchingRuns = [
  fixture(202, 2, 'confirmed', [...sampleIds.slice(0, 4), demo, sampleStudentId(5)], '2026-11-19T06:00:00Z', [2, 0]),
  fixture(203, 3, 'done', [demo, ...sampleIds.slice(0, 7)], '2026-11-27T06:00:00Z'),
  fixture(204, 4, 'done', sampleIds.slice(0, 8), '2026-11-27T07:00:00Z'),
  fixture(205, 5, 'confirmed', applicants(5), '2026-11-21T06:00:00Z', [2]),
  {
    ...fixture(207, 7, 'failed', applicants(7), '2026-11-28T09:00:00Z'),
    error_message: '이전 시연에서 중단된 작업입니다. 새 매칭 작업을 실행할 수 있습니다.',
  },
];

export const mockTeams = [
  ...finalizeMockTeams(mockMatchingRuns[0], 301),
  ...finalizeMockTeams(mockMatchingRuns[3], 305),
];
