import { createContext, useContext, useState } from 'react';
import { useMockAuth } from '../app/MockAuthProvider';
import { expandPersonalSchedules } from '../timetable/personalSchedule';
import { mockAccount } from './auth';

const PersonalScheduleContext = createContext(null);

const demoSchedules = [
  { id: 1, label: '근로 장학', type: 'work', days: ['TUE'], start: '18:00', end: '19:30', memo: '' },
  { id: 2, label: '통학', type: 'commute', days: ['THU'], start: '16:30', end: '17:30', memo: '' },
];

export function useMockPersonalSchedules() {
  const { user } = useMockAuth();
  const { records, commit } = useContext(PersonalScheduleContext);
  const initial = user.email === mockAccount.email ? demoSchedules : [];
  const schedules = records.get(user.email)?.schedules ?? initial;

  return {
    schedules,
    busyIntervals: expandPersonalSchedules(schedules),
    updateSchedules: (update) => commit(user.email, initial, update),
  };
}

export default function MockPersonalScheduleProvider({ children }) {
  const [records, setRecords] = useState(() => new Map());

  function commit(email, initial, update) {
    setRecords((previous) => {
      const record = previous.get(email);
      let nextId = record?.nextId ?? Math.max(0, ...initial.map(({ id }) => id)) + 1;
      const schedules = update(record?.schedules ?? initial).map((schedule) =>
        schedule.id == null ? { ...schedule, id: nextId++ } : schedule);
      return new Map(previous).set(email, { schedules, nextId });
    });
  }

  return (
    <PersonalScheduleContext.Provider value={{ records, commit }}>
      {children}
    </PersonalScheduleContext.Provider>
  );
}
