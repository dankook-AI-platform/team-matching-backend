// 이름은 예전 그대로지만 실제 데이터다: 내 분반들의 팀플·수강생·매칭 실행·확정 팀을 백엔드에서 읽는다.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { readCache, writeCache } from '../api/cache';
import { api } from '../api/client';
import { useMockAuth } from '../app/MockAuthProvider';
import { getJoinedProject, toStudentProject } from './courseProjectService';
import { useMockCourseMembership, useMockCourseRecords } from './MockCourseMembershipProvider';
import { useMockTimetable } from './MockTimetableProvider';
import { activeRunStatuses } from './matchingService';

const ProjectParticipationContext = createContext(null);
const POLL_MS = 1500;
const empty = { projects: [], applications: [], runs: [], teams: [], rosters: new Map() };

export function useMockProjectData() {
  return useContext(ProjectParticipationContext);
}

export function useMockCourseProjects() {
  const { user } = useMockAuth();
  const { joinedSections, sections } = useMockCourseMembership();
  const { timetable } = useMockTimetable();
  const { projects, teams, apply, cancelApplication } = useMockProjectData();
  return {
    joinedSections,
    sections,
    projects: joinedSections.flatMap((section) => projects
      .filter(({ section_id }) => section_id === section.id)
      .map((project) => toStudentProject({ project, section, timetable, teams, userId: user.id }))),
    getProjectAccess: (projectId) => getJoinedProject(projectId, joinedSections, projects),
    applyToProject: (projectId) => apply(projectId),
    cancelApplication,
  };
}

const toStudent = (s) => ({
  id: s.user_id,
  name: s.display_name,
  hasTimetable: s.has_timetable,
  shareConsent: s.share_consent,
  hasCourse: s.has_course,
  eligible: s.has_course && s.share_consent,
  appliedProjectIds: s.applied_project_ids,
});

async function getData(path) {
  const response = await api('GET', path);
  return response.success ? response.data : [];
}

// 팀플·수강생·매칭 기록·내 팀을 한 번의 요청으로 받는다 (분반·팀플마다 따로 부르지 않음)
async function loadAll(sections) {
  if (!sections.length) return { projects: [], rosters: new Map(), applications: [], runs: [], teams: [] };
  const response = await api('GET', '/sections/overview');
  if (!response.success) return null;
  const { projects, students, runs, teams } = response.data;
  const rosters = new Map(Object.entries(students).map(([id, list]) => [id, list.map(toStudent)]));
  const applications = [...rosters.values()].flat()
    .flatMap(({ id, appliedProjectIds }) => appliedProjectIds.map((project_id) => ({ project_id, user_id: id })));
  return {
    projects: projects.map((p) => ({ ...p, section_id: String(p.section_id) })),
    rosters,
    applications,
    runs,
    teams,
  };
}

export default function MockProjectParticipationProvider({ children }) {
  const { user } = useMockAuth();
  const { sections, loaded: sectionsLoaded } = useMockCourseRecords();
  const [data, setData] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    const next = await loadAll(sections);
    if (!next) return; // 잠깐 실패하면 지금 화면(캐시)을 그대로 둔다
    if (request === latest.current) {
      setData(next);
      setLoaded(true);
      if (user) writeCache(user.id, 'projects', { ...next, rosters: [...next.rosters] });
    }
  }, [sections, user]);

  useEffect(() => {
    if (user) {
      const cached = readCache(user.id, 'projects');
      if (cached) {
        setData({ ...cached, rosters: new Map(cached.rosters) });
        setLoaded(true);
      }
      if (sectionsLoaded) reload();
      else if (!cached) setLoaded(false); // 다른 계정 데이터가 잠깐 보이지 않게
    } else {
      setData(empty);
      setLoaded(true);
    }
  }, [user, sectionsLoaded, reload]);

  // 매칭은 서버에서 뒤로 돌기 때문에, 진행 중인 작업이 있으면 끝날 때까지 다시 읽는다.
  const hasActiveRun = data.runs.some(({ status }) => activeRunStatuses.includes(status));
  useEffect(() => {
    if (!hasActiveRun) return undefined;
    const timer = setTimeout(reload, POLL_MS);
    return () => clearTimeout(timer);
  }, [hasActiveRun, data, reload]);

  async function mutate(method, path, body) {
    const response = await api(method, path, body);
    if (response.success) await reload();
    return response;
  }

  const value = {
    ...data,
    reload,
    apply: (projectId) => mutate('POST', '/projects/' + projectId + '/join', {}),
    async createProject(sectionId, values) {
      const section = sections.find(({ id }) => id === sectionId);
      const recruit = values.matching_type === 'recruit';
      const response = await mutate('POST', '/projects', {
        section_id: Number(sectionId),
        course_name: section?.course_name,
        title: (values.title ?? '').trim(),
        matching_type: values.matching_type,
        team_size: Number(values.team_size),
        min_meeting_minutes: Number(values.min_meeting_minutes),
        // 입력은 한국 시간(datetime-local)으로 받는다
        deadline: recruit && values.deadline ? values.deadline + ':00+09:00' : null,
      });
      return response.success ? { project: response.data } : { error: response.error.message };
    },
    cancelApplication: (projectId) => mutate('DELETE', '/projects/' + projectId + '/join'),
    async updateProject(projectId, values) {
      const response = await mutate('PUT', '/projects/' + projectId, {
        title: (values.title ?? '').trim(),
        team_size: Number(values.team_size),
        min_meeting_minutes: Number(values.min_meeting_minutes),
        deadline: values.deadline ? values.deadline + ':00+09:00' : null,
      });
      return response.success ? { project: response.data } : { error: response.error.message };
    },
    deleteProject: (projectId) => mutate('DELETE', '/projects/' + projectId),
    reopenProject: (projectId) => mutate('POST', '/projects/' + projectId + '/reopen'),
    startMatching: (sectionId, projectId, preview = false) => mutate('POST', '/projects/' + projectId + '/matching-runs' + (preview ? '?preview=true' : '')),
    setRecruitment: (projectId, open) => mutate('PUT', '/projects/' + projectId + '/recruitment', { open }),
    voteMeeting: (teamId, slots) => mutate('PUT', '/teams/' + teamId + '/votes', { slots }),
    chooseMeeting: (teamId, meeting) => mutate('PUT', '/teams/' + teamId + '/meeting', meeting),
    confirmMatching: (sectionId, projectId, runId) => mutate('POST', '/matching-runs/' + runId + '/confirm'),
  };

  if (!loaded) return <p className="app-loading" role="status">불러오는 중…</p>;
  return <ProjectParticipationContext.Provider value={value}>{children}</ProjectParticipationContext.Provider>;
}
