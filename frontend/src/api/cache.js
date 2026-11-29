// 새로고침·재로그인 때 서버 응답을 기다리지 않고 마지막 화면을 바로 그리기 위한 사용자별 캐시.
// 화면은 캐시로 먼저 그리고, 서버에서 받은 최신 값으로 곧바로 바꾼다. 권한은 서버가 매 요청 다시 확인한다.
const PREFIX = 'teamMatching.cache.';

export function readCache(userId, key) {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key));
    return saved && saved.userId === userId ? saved.data : undefined;
  } catch {
    return undefined;
  }
}

export function writeCache(userId, key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ userId, data }));
  } catch {
    // 저장소가 가득 찼거나 막힌 환경이면 매번 서버에서 받는다
  }
}

// 로그아웃 때: 공용 PC에 이전 사용자의 시간표·수강생 목록이 남지 않게 지운다.
export function clearCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // 지울 것도 없다
  }
}
