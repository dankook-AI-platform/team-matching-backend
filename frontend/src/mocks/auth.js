export const mockAccount = {
  email: 'demo@example.com',
  password: 'Teamplay123!',
  name: '테스트 사용자',
};

export const mockCourseOperators = [
  { email: 'admin@example.com', password: 'TeamplayAdmin123!', name: '관리자 김교수' },
  { email: 'admin2@example.com', password: 'TeamplayAdmin123!', name: '관리자 이교수' },
];

export function canOpenMockCourse(user) {
  return mockCourseOperators.some(({ email }) => email === user?.email);
}

export function getMockHomePath(user) {
  return canOpenMockCourse(user) ? '/admin' : '/dashboard';
}

export function getMockReturnPath(user, from) {
  const fallback = getMockHomePath(user);
  if (!from || typeof from.pathname !== 'string' || !from.pathname.startsWith('/') ||
    from.pathname.startsWith('//') || from.pathname.includes('\\') ||
    ['/', '/login', '/signup'].includes(from.pathname)) return fallback;

  const { pathname, search, hash } = from;
  const adminPath = /^\/admin(?:\/|$)/i.test(pathname);
  const legacyAdminPath = pathname === '/projects/new' || pathname.startsWith('/matching-runs/');
  if (canOpenMockCourse(user) ? !adminPath && !legacyAdminPath : adminPath) return fallback;
  return pathname + (typeof search === 'string' && search.startsWith('?') ? search : '')
    + (typeof hash === 'string' && hash.startsWith('#') ? hash : '');
}
