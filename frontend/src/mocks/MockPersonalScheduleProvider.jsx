// 이름은 예전 그대로지만 실제 데이터다: 개인 일정을 백엔드(/users/me/busy-intervals)에 요일별로 저장한다.
import { createContext, useContext, useEffect, useState } from 'react';
import { readCache, writeCache } from '../api/cache';
import { api } from '../api/client';
import { useMockAuth } from '../app/MockAuthProvider';
import { expandPersonalSchedules } from '../timetable/personalSchedule';

const PersonalScheduleContext = createContext(null);

// 서버는 요일마다 한 행이라, 이름·종류·시간·메모가 같은 행을 화면의 일정 하나로 묶는다.
function groupIntervals(intervals) {
  const groups = new Map();
  for (const { label, type, memo, day, start, end } of intervals) {
    const key = JSON.stringify([label, type, memo, start, end]);
    const group = groups.get(key) ?? { id: groups.size + 1, label, type, memo, start, end, days: [] };
    group.days.push(day);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function toIntervals(schedules) {
  return schedules.flatMap(({ label, type, memo, days, start, end }) => (
    days.map((day) => ({ label, type, memo: memo ?? '', day, start, end }))
  ));
}

export function useMockPersonalSchedules() {
  const { schedules, update } = useContext(PersonalScheduleContext);
  return { schedules, busyIntervals: expandPersonalSchedules(schedules), updateSchedules: update };
}

export default function MockPersonalScheduleProvider({ children }) {
  const { user } = useMockAuth();
  const [schedules, setSchedules] = useState([]);

  useEffect(() => {
    if (!user) {
      setSchedules([]);
      return;
    }
    setSchedules(readCache(user.id, 'schedules') ?? []);
    api('GET', '/users/me/busy-intervals').then((response) => {
      if (!response.success) return;
      const next = groupIntervals(response.data);
      setSchedules(next);
      writeCache(user.id, 'schedules', next);
    });
  }, [user]);

  async function update(change) {
    const response = await api('PUT', '/users/me/busy-intervals', { intervals: toIntervals(change(schedules)) });
    if (response.success) {
      const next = groupIntervals(response.data);
      setSchedules(next);
      writeCache(user.id, 'schedules', next);
    } else window.alert(response.error.message);
    return response;
  }

  return (
    <PersonalScheduleContext.Provider value={{ schedules, update }}>
      {children}
    </PersonalScheduleContext.Provider>
  );
}
