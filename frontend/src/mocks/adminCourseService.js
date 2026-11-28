import { canOpenMockCourse } from './auth.js';
import { normalizeCourseName } from './courseProjectService.js';
import { mockSemester } from './studentDashboard.js';

export function canManageMockCourse(user, sectionId, managers) {
  return Boolean(user && managers.get(sectionId) === user.email);
}

export function summarizeManagedCourses(courses) {
  const projectEntries = courses.flatMap(({ section, projects }) => projects.map((project) => ({ section, project })));
  const pending = projectEntries.flatMap(({ section, project }) => (
    project.isConfirmed ? [] : project.runs.filter(({ status }) => status === 'done')
      .map((run) => ({ section, run, project: { ...project, runStatus: run.status } }))
  ));
  return {
    projectEntries,
    pending,
    memberships: courses.reduce((sum, course) => sum + course.students.length, 0),
    ongoing: courses.reduce((sum, course) => sum + course.ongoingCount, 0),
    confirmed: projectEntries.filter(({ project }) => project.isConfirmed).length,
  };
}

export function createMockCourse(user, values, catalog) {
  if (!canOpenMockCourse(user)) return { error: '수업 개설 권한이 없습니다.' };
  const course_name = (values.course_name ?? '').trim();
  const section_number = (values.section_number ?? '').trim();
  const academic_year = (values.academic_year ?? '').trim();
  const term = values.term;
  const { day, start, end } = values;
  if (!course_name || course_name.length > 100 || !section_number || section_number.length > 20) {
    return { error: '과목명(100자 이하)과 분반(20자 이하)을 입력해 주세요.' };
  }
  if (!/^\d{4}$/.test(academic_year) || !['1', '2'].includes(term)) {
    return { error: '네 자리 학년도와 학기를 입력해 주세요.' };
  }
  if (day || start || end) {
    const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].includes(day) ||
      !time.test(start) || !time.test(end) || start >= end) {
      return { error: '수업시간을 입력할 경우 요일, 시작 시간, 종료 시간을 모두 확인해 주세요.' };
    }
  }
  const semester = academic_year + '-' + term;
  if (catalog.sections.some((section) => normalizeCourseName(section.course_name) === normalizeCourseName(course_name)
    && section.section_number.toLowerCase() === section_number.toLowerCase()
    && (section.semester ?? mockSemester.id) === semester)) {
    return { error: '같은 학기에 동일한 과목명과 분반이 이미 있습니다.' };
  }
  const section = {
    id: 'mock-section-' + (catalog.sections.length + 1),
    course_name, section_number, semester,
    instructor: values.instructor?.trim(),
    day, start, end,
    room: values.room?.trim(),
    description: values.description?.trim(),
  };
  let code;
  do {
    const bytes = crypto.getRandomValues(new Uint32Array(1));
    code = 'MOCK-' + bytes[0].toString(16).padStart(8, '0').toUpperCase();
  } while (catalog.invites.has(code));
  return {
    section,
    catalog: {
      sections: [...catalog.sections, section],
      invites: new Map(catalog.invites).set(code, section.id),
      managers: new Map(catalog.managers).set(section.id, user.email),
    },
  };
}

export function createMockProject({ user, section, managers, projects, values }) {
  if (!section || !canManageMockCourse(user, section.id, managers)) {
    return { error: '이 수업의 팀플을 생성할 권한이 없습니다.' };
  }
  const title = (values.title ?? '').trim();
  const { matching_type } = values;
  const team_size = Number(values.team_size);
  const min_meeting_minutes = Number(values.min_meeting_minutes);
  if (!title || title.length > 100 || !['recruit', 'auto'].includes(matching_type)) {
    return { error: '팀플 제목(100자 이하)과 유형을 확인해 주세요.' };
  }
  if (!Number.isInteger(team_size) || team_size < 2 || team_size > 20 ||
    !Number.isInteger(min_meeting_minutes) || min_meeting_minutes < 30 || min_meeting_minutes > 240) {
    return { error: '최대 팀 인원은 2~20명, 최소 회의시간은 30~240분의 정수로 입력해 주세요.' };
  }

  let deadline = null;
  if (matching_type === 'recruit' && values.deadline) {
    const local = values.deadline;
    const timestamp = Date.parse(local + ':00+09:00');
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || !Number.isFinite(timestamp)
      || new Date(timestamp + 9 * 60 * 60 * 1000).toISOString().slice(0, 16) !== local) {
      return { error: '신청 마감 날짜와 시간을 확인해 주세요.' };
    }
    deadline = new Date(timestamp).toISOString();
  }
  return {
    project: {
      id: Math.max(0, ...projects.map(({ id }) => id)) + 1,
      owner_id: user.email,
      section_id: section.id,
      course_name: section.course_name,
      title, matching_type, team_size, min_meeting_minutes, deadline,
      status: 'open',
      applicant_count: 0,
    },
  };
}
