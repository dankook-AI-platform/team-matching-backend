// 이름은 예전 그대로지만 실제 데이터다: 내 시간표를 백엔드(/timetables/me)에서 읽고 저장한다.
import { createContext, useContext, useEffect, useState } from 'react';
import { readCache, writeCache } from '../api/cache';
import { api } from '../api/client';
import { useMockAuth } from '../app/MockAuthProvider';

const MockTimetableContext = createContext(null);
const emptyTimetable = { semester: null, share_consent: false, entries: [] };

const toInput = ({ course_name, day, start, end, room }) => ({ course_name, day, start, end, room: room || null });

export function useMockTimetable() {
  return useContext(MockTimetableContext);
}

export default function MockTimetableProvider({ children }) {
  const { user } = useMockAuth();
  const [timetable, setTimetable] = useState(emptyTimetable);

  useEffect(() => {
    if (!user) {
      setTimetable(emptyTimetable);
      return;
    }
    setTimetable(readCache(user.id, 'timetable') ?? emptyTimetable);
    api('GET', '/timetables/me').then((response) => {
      if (!response.success) return;
      setTimetable(response.data);
      writeCache(user.id, 'timetable', response.data);
    });
  }, [user]);

  async function put(next) {
    const response = await api('PUT', '/timetables/me', {
      semester: next.semester ?? null,
      share_consent: next.share_consent,
      entries: next.entries.map(toInput),
    });
    if (response.success) {
      setTimetable(response.data);
      writeCache(user.id, 'timetable', response.data);
    }
    return response;
  }

  // 저장 결과를 화면이 따로 보여주지 않는 변경은 실패만 알린다
  const putOrAlert = (next) => put(next).then((response) => {
    if (!response.success) window.alert(response.error.message);
    return response;
  });

  const value = {
    timetable,
    saveTimetable: put,
    setShareConsent: (shareConsent) => putOrAlert({ ...timetable, share_consent: shareConsent }),
    updateTimetableEntries: (update) => putOrAlert({ ...timetable, entries: update(timetable.entries) }),
  };
  return <MockTimetableContext.Provider value={value}>{children}</MockTimetableContext.Provider>;
}
