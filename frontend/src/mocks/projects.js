import { mockCourseManagers } from './courses.js';
import { mockAccount } from './auth.js';

// section_id는 분반 흐름을 위한 Mock 관계다.
export const mockProjects = [
  {
    id: 1, section_id: 'data-structures-01', title: '자료구조 스터디 팀플',
    matching_type: 'recruit', status: 'open', team_size: 4,
    min_meeting_minutes: 60, deadline: '2026-12-04T23:59:00+09:00',
  },
  {
    id: 2, section_id: 'service-design-01', title: '서비스 디자인 팀 프로젝트',
    matching_type: 'auto', status: 'confirmed', team_size: 3, min_meeting_minutes: 60,
  },
  {
    id: 3, section_id: 'data-visualization-01', title: '데이터 시각화 팀플',
    matching_type: 'auto', status: 'closed', team_size: 4, min_meeting_minutes: 60,
  },
  {
    id: 4, section_id: 'data-structures-01', title: '알고리즘 구현 팀플',
    matching_type: 'auto', status: 'closed', team_size: 4, min_meeting_minutes: 90,
  },
  {
    id: 5, section_id: 'data-structures-01', title: '자료구조 실습 발표',
    matching_type: 'recruit', status: 'confirmed', team_size: 4,
    min_meeting_minutes: 60, deadline: '2026-11-20T23:59:00+09:00',
  },
  {
    id: 6, section_id: 'data-visualization-01', title: '데이터 시각화 사례 발표',
    matching_type: 'recruit', status: 'open', team_size: 4,
    min_meeting_minutes: 60, deadline: null,
  },
  {
    id: 7, section_id: 'data-visualization-01', title: '데이터 시각화 실습',
    matching_type: 'recruit', status: 'closed', team_size: 3,
    min_meeting_minutes: 60, deadline: '2026-11-26T23:59:00+09:00',
  },
  {
    id: 8, section_id: 'data-visualization-01', title: '공공데이터 대시보드 팀플',
    matching_type: 'auto', status: 'open', team_size: 4, min_meeting_minutes: 90,
  },
].map((project) => ({ ...project, owner_id: mockCourseManagers.get(project.section_id) }));

export const sampleStudentId = (number) => 'sample-student-' + number;

export const mockApplications = [
  [1, [mockAccount.email, ...[1, 2, 3, 4, 5, 6, 9].map(sampleStudentId)]],
  [5, [1, 2, 3, 4].map(sampleStudentId)],
  [6, [8, 9].map(sampleStudentId)],
  [7, [mockAccount.email, ...[1, 2, 3, 4, 5].map(sampleStudentId)]],
].flatMap(([project_id, ids]) => ids.map((user_id) => ({ project_id, user_id })));
