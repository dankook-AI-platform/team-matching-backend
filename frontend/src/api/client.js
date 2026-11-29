import { createClient } from '@supabase/supabase-js';

// 배포(Vercel)에서는 같은 도메인의 /api 를 백엔드로 넘기므로 기본값이 빈 주소(같은 출처)다.
const apiUrl = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '')).replace(/\/$/, '') + '/api/v1';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Supabase 프로젝트 주소·공개키(anon/publishable)가 없으면 로그인 기능을 끈다.
export const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

// 개발 서버에서만: Supabase 없이 로컬 백엔드를 시험할 때 localStorage.devToken에 넣은 토큰을 쓴다 (백엔드가 서명을 검증한다).
function readDevToken() {
  if (!import.meta.env.DEV) return null;
  try {
    return localStorage.getItem('devToken');
  } catch {
    return null;
  }
}

async function getToken() {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session.access_token;
  }
  return readDevToken();
}

export function hasDevToken() {
  return Boolean(readDevToken());
}

const networkFailure = { success: false, error: { code: 'NETWORK_ERROR', message: '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' } };

/** 백엔드 공통 응답 {success, data} | {success: false, error: {code, message}} 를 그대로 돌려준다. 예외를 던지지 않는다. */
export async function api(method, path, body) {
  const token = await getToken();
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  try {
    const response = await fetch(apiUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (json && typeof json.success === 'boolean') return json;
    return { success: false, error: { code: 'HTTP_' + response.status, message: '요청을 처리하지 못했습니다.' } };
  } catch {
    return networkFailure;
  }
}
