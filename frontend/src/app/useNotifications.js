import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useMockAuth } from './MockAuthProvider';

const REFRESH_MS = 60 * 1000; // 팀 배정 등은 자주 바뀌지 않아 1분마다면 충분

// 서버 알림: 내 팀 배정, 내 수업의 새 팀플, (교수) 확정을 기다리는 매칭 결과
export default function useNotifications() {
  const { user } = useMockAuth();
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    const response = await api('GET', '/users/me/notifications');
    if (response.success) setItems(response.data);
  }, [user]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function markRead() {
    if (!items.some(({ unread }) => unread)) return;
    setItems((current) => current.map((item) => ({ ...item, unread: false })));
    await api('POST', '/users/me/notifications/read');
  }

  return { items, unreadCount: items.filter(({ unread }) => unread).length, markRead };
}
