export const mockSemester = { id: '2026-2', label: '2026학년도 2학기' };

// shortcut: 알림 API가 아직 없어 빈 목록을 준다. 매칭 확정 알림이 필요해지면 백엔드에 알림을 추가한다.
export function getStudentDashboard() {
  return { isDemo: false, timetable: null, notifications: [] };
}
