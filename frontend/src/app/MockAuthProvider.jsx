// 이름은 예전 그대로지만 실제 로그인이다: Supabase Auth로 로그인하고, 백엔드 /users/me로 이름·관리자 여부를 받는다.
import { createContext, startTransition, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { clearCache } from '../api/cache';
import { api, hasDevToken, supabase } from '../api/client';

const MockAuthContext = createContext(null);

export function useMockAuth() {
  return useContext(MockAuthContext);
}

export function useMockLogout() {
  const { logout } = useMockAuth();
  const navigate = useNavigate();
  return () => {
    startTransition(async () => {
      await logout();
      navigate('/', { replace: true });
    });
  };
}

const notConfigured = 'Supabase 설정(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)이 없어 로그인할 수 없습니다.';

// 새로고침 때 서버 응답(첫 요청은 서버가 켜지느라 느릴 수 있음)을 기다리지 않도록 마지막 내 정보를 기억해 둔다.
// 이름·이메일·관리자 여부뿐이고, 권한은 서버가 매 요청 다시 확인한다.
const ME_KEY = 'teamMatching.me';

function readCachedMe(userId) {
  try {
    const me = JSON.parse(localStorage.getItem(ME_KEY));
    return me && me.id === userId ? me : null;
  } catch {
    return null;
  }
}

function writeCachedMe(me) {
  try {
    if (me) localStorage.setItem(ME_KEY, JSON.stringify(me));
    else localStorage.removeItem(ME_KEY);
  } catch {
    // 저장소를 못 쓰는 환경이면 매번 서버에서 받는다
  }
}

const sameUser = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function MockAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const loadMe = useCallback(async () => {
    const response = await api('GET', '/users/me');
    if (!response.success) {
      // 로그인이 풀린 경우만 비운다. 서버가 잠깐 느리거나 실패하면 기억해 둔 정보로 계속 쓴다.
      if (response.error.code === 'UNAUTHORIZED') {
        writeCachedMe(null);
        setUser(null);
      }
      return null;
    }
    const me = { id: response.data.id, email: response.data.email ?? '', name: response.data.display_name, is_admin: response.data.is_admin };
    writeCachedMe(me);
    setUser((current) => (sameUser(current, me) ? current : me));
    return me;
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const cached = session && readCachedMe(session.user.id);
      if (cached) {
        setUser(cached);
        setReady(true);
        loadMe(); // 바뀐 게 있으면 뒤에서 갱신
        return;
      }
      if (session || hasDevToken()) await loadMe();
      if (active) setReady(true);
    }
    restore();
    const subscription = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        writeCachedMe(null);
        clearCache();
        setUser(null);
      }
    }).data.subscription;
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [loadMe]);

  async function login({ email, password }) {
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { error: '이메일 또는 비밀번호가 올바르지 않습니다.' };
    const me = await loadMe();
    return me ? { user: me } : { error: '로그인은 되었지만 서버에서 계정 정보를 불러오지 못했습니다.' };
  }

  async function signup({ email, password, options }) {
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.signUp({ email: email.trim(), password, options });
    if (!error) return {};
    if (/registered|exists/i.test(error.message)) return { error: '이미 가입한 이메일입니다.' };
    // Supabase 무료 메일은 시간당 발송 한도가 있다
    if (/rate limit/i.test(error.message)) return { error: '가입 요청이 많아 지금은 인증 메일을 보낼 수 없습니다. 잠시 후 다시 시도하거나 운영자에게 문의해 주세요.' };
    return { error: error.message };
  }

  async function becomeProfessor(code) {
    const response = await api('POST', '/users/me/professor', { code });
    if (response.success) await loadMe();
    return response;
  }

  async function logout() {
    writeCachedMe(null);
    clearCache();
    await supabase?.auth.signOut();
    try {
      localStorage.removeItem('devToken');
    } catch {
      // 저장소를 못 쓰는 환경이면 지울 것도 없다
    }
    setUser(null);
  }

  if (!ready) return <p className="app-loading" role="status">불러오는 중…</p>;
  return (
    <MockAuthContext.Provider value={{ user, login, signup, logout, becomeProfessor, refreshUser: loadMe }}>
      {children}
    </MockAuthContext.Provider>
  );
}
