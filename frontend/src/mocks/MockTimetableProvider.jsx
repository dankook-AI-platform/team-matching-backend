import { createContext, useCallback, useContext, useState } from 'react';
import { useMockAuth } from '../app/MockAuthProvider';
import { sampleStudents } from './courses';
import { getStudentDashboard } from './studentDashboard';

const MockTimetableContext = createContext(null);
const emptyTimetable = { semester: null, share_consent: false, entries: [] };

function getInitialTimetable(email) {
  return { ...emptyTimetable, ...(sampleStudents.get(email)?.timetable ?? getStudentDashboard({ email }).timetable) };
}

export function useMockTimetableReader() {
  const { records } = useContext(MockTimetableContext);
  return useCallback((email) => records.get(email)?.timetable ?? getInitialTimetable(email), [records]);
}

export function useMockTimetable() {
  const { user } = useMockAuth();
  const { records, commit } = useContext(MockTimetableContext);
  const initialTimetable = getInitialTimetable(user.email);

  return {
    timetable: records.get(user.email)?.timetable ?? initialTimetable,
    setShareConsent: (shareConsent) => commit(user.email, initialTimetable, (current) => ({
      ...current,
      share_consent: shareConsent,
    })),
    saveTimetable: (payload) => commit(user.email, initialTimetable, (_, getNextId) => ({
      ...payload,
      entries: payload.entries.map((entry) => ({ ...entry, id: getNextId() })),
    })),
    updateTimetableEntries: (update) => commit(user.email, initialTimetable, (current, getNextId) => ({
      ...current,
      entries: update(current.entries).map((entry) => entry.id == null ? { ...entry, id: getNextId() } : entry),
    })),
  };
}

export default function MockTimetableProvider({ children }) {
  const [records, setRecords] = useState(() => new Map());

  function commit(email, initialTimetable, update) {
    setRecords((previous) => {
      const record = previous.get(email);
      const current = record?.timetable ?? initialTimetable;
      let nextId = record?.nextId ?? Math.max(0, ...current.entries.map(({ id }) => id)) + 1;
      const timetable = update(current, () => nextId++);
      return new Map(previous).set(email, { timetable, nextId });
    });
  }

  return (
    <MockTimetableContext.Provider value={{ records, commit }}>
      {children}
    </MockTimetableContext.Provider>
  );
}
