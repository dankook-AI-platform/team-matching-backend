import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useMockAuth } from '../app/MockAuthProvider';
import { applyForMockProject, getJoinedProject, getStudentCourseProjects } from './courseProjectService';
import { useMockCourseMembership, useMockCourseRecords } from './MockCourseMembershipProvider';
import { useMockTimetable, useMockTimetableReader } from './MockTimetableProvider';
import { createMockProject } from './adminCourseService';
import { mockApplications, mockProjects } from './projects';
import { mockMatchingRuns, mockTeams } from './matchingFixtures';
import { completeMatchingRun, confirmMatchingRun, createMatchingRun, getCourseRoster, getManagedProject, getMatchingTargets } from './matchingService';

const ProjectParticipationContext = createContext(null);

export function useMockProjectData() {
  return useContext(ProjectParticipationContext);
}

export function useMockCourseProjects() {
  const { user } = useMockAuth();
  const { joinedSections, sections } = useMockCourseMembership();
  const { timetable } = useMockTimetable();
  const { projects, applications, apply, runs, teams } = useMockProjectData();
  return {
    joinedSections,
    sections,
    projects: getStudentCourseProjects({ sections: joinedSections, user, timetable, sessionApplications: applications, projects, runs, teams }),
    getProjectAccess: (projectId) => getJoinedProject(projectId, joinedSections, projects),
    applyToProject: (projectId) => apply({ user, joinedSections, projectId }),
  };
}

export default function MockProjectParticipationProvider({ children }) {
  const { user, getDisplayName } = useMockAuth();
  const { sections, managers, records } = useMockCourseRecords();
  const readTimetable = useMockTimetableReader();
  const [data, setData] = useState({
    projects: mockProjects, applications: mockApplications, runs: mockMatchingRuns, teams: mockTeams,
  });
  const current = useRef(data);
  const timers = useRef(new Set());

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      for (const timer of activeTimers) clearTimeout(timer);
      activeTimers.clear();
    };
  }, []);

  function commit(patch) {
    const next = { ...current.current, ...patch };
    current.current = next;
    setData(next);
  }

  function apply(input) {
    const { projects, applications } = current.current;
    const result = applyForMockProject({ ...input, projects, sessionApplications: applications });
    if (result.success) {
      commit({ applications: [...applications, result.data] });
    }
    return result;
  }

  function createProject(sectionId, values) {
    const section = sections.find(({ id }) => id === sectionId);
    const { projects } = current.current;
    const result = createMockProject({ user, section, managers, projects, values });
    if (result.project) {
      commit({ projects: [...projects, result.project] });
    }
    return result;
  }

  function schedule(delay, callback) {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      callback();
    }, delay);
    timers.current.add(timer);
  }

  function advance(runId, fromStatus, update) {
    const { runs } = current.current;
    const run = runs.find(({ id }) => id === runId);
    if (run?.status !== fromStatus) return;
    commit({ runs: runs.map((item) => item.id === runId ? update(item) : item) });
  }

  function startMatching(sectionId, projectId, scenario) {
    const { projects, applications, runs } = current.current;
    const access = getManagedProject({ user, sectionId, projectId, managers, projects });
    if (access.error) return access;
    const { project } = access;
    const section = sections.find(({ id }) => id === sectionId);
    const roster = getCourseRoster(section, records, readTimetable, getDisplayName);
    const targets = getMatchingTargets(project, roster, applications);
    const result = createMatchingRun({ project, runs, targets, scenario });
    if (result.error) return result;
    const { run } = result;
    commit({
      runs: [...runs, run],
      projects: projects.map((item) => item.id === projectId ? { ...item, status: 'closed' } : item),
    });
    schedule(450, () => advance(run.id, 'queued', (item) => ({ ...item, status: 'running' })));
    schedule(2500, () => advance(run.id, 'running', (item) => completeMatchingRun(item, scenario)));
    return result;
  }

  function confirmMatching(sectionId, projectId, runId) {
    const { projects, runs, teams } = current.current;
    const access = getManagedProject({ user, sectionId, projectId, managers, projects });
    if (access.error) return access;
    const result = confirmMatchingRun({ project: access.project, runId, runs, teams });
    if (!result.error) {
      commit({
        projects: projects.map((item) => item.id === projectId ? { ...item, status: 'confirmed' } : item),
        runs: runs.map((item) => item.id === runId ? result.run : item),
        teams: [...teams, ...result.teams],
      });
    }
    return result;
  }

  return (
    <ProjectParticipationContext.Provider value={{ ...data, apply, createProject, startMatching, confirmMatching }}>
      {children}
    </ProjectParticipationContext.Provider>
  );
}
