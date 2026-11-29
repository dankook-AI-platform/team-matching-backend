// 3~8월은 그 해 1학기(여름방학 포함), 9~12월은 2학기, 1~2월은 전년도 2학기(겨울방학)
export function currentSemester(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const [y, term] = month >= 3 && month <= 8 ? [year, 1] : month >= 9 ? [year, 2] : [year - 1, 2];
  return { id: y + '-' + term, label: y + '학년도 ' + term + '학기' };
}

export const mockSemester = currentSemester();

export function getStudentDashboard() {
  return { isDemo: false, timetable: null, notifications: [] };
}
