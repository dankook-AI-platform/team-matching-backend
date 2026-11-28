import { mockAccount } from './auth.js';

export const mockSemester = { id: '2026-2', label: '2026학년도 2학기' };

const emptyDashboard = {
  isDemo: false,
  timetable: null,
  notifications: [],
};

const demoDashboard = {
  isDemo: true,
  timetable: {
    semester: mockSemester.id,
    entries: [
      { id: 1, course_name: '자료구조', day: 'MON', start: '09:00', end: '10:30', room: '공학관 302' },
      { id: 2, course_name: '서비스 디자인', day: 'TUE', start: '13:00', end: '14:30', room: '창의관 204' },
      { id: 3, course_name: '자료구조', day: 'WED', start: '09:00', end: '10:30', room: '공학관 302' },
      { id: 4, course_name: '서비스 디자인', day: 'THU', start: '13:00', end: '14:30', room: '창의관 204' },
      { id: 5, course_name: '자료구조', day: 'FRI', start: '15:00', end: '16:30', room: '공학관 401' },
      { id: 6, course_name: '데이터 시각화', day: 'MON', start: '14:30', end: '16:00', room: '정보관 201' },
      { id: 7, course_name: '글쓰기', day: 'FRI', start: '10:30', end: '11:30', room: '인문관 108' },
    ],
  },
  notifications: [
    { id: 1, message: '서비스 디자인 팀 프로젝트의 팀 매칭이 확정되었습니다.' },
  ],
};

export function getStudentDashboard(user) {
  return user.email === mockAccount.email ? demoDashboard : emptyDashboard;
}

