// 관리자(교수자) 여부는 백엔드가 ADMIN_EMAILS로 정해 /users/me의 is_admin으로 준다.
export function canOpenMockCourse(user) {
  return Boolean(user?.is_admin);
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
