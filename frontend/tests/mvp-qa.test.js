import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getMockReturnPath } from '../src/mocks/auth.js';
import { getJoinedProject, toStudentProject } from '../src/mocks/courseProjectService.js';
import { getMyTeamSelection, getRecommendedSlots } from '../src/mocks/teamService.js';
import { getImageDimensionError, inspectImageFile } from '../src/timetable/imageUpload.js';
import { buildMeetingIcs } from '../src/timetable/meetingCalendar.js';
import { currentSemester } from '../src/mocks/studentDashboard.js';

const student = { id: 'u-student', email: 'student@example.com', is_admin: false };
const owner = { id: 'u-prof', email: 'prof@example.com', is_admin: true };

test('protected login restores compatible deep links and ignores invalid or incompatible paths', () => {
  assert.equal(getMockReturnPath(student, { pathname: '/projects/2/teams' }), '/projects/2/teams');
  assert.equal(getMockReturnPath(owner, { pathname: '/admin/results', search: '?view=all' }), '/admin/results?view=all');
  assert.equal(getMockReturnPath(owner, { pathname: '/matching-runs/204' }), '/matching-runs/204');
  assert.equal(getMockReturnPath(student, { pathname: '/admin/results' }), '/dashboard');
  assert.equal(getMockReturnPath(owner, { pathname: '/timetable' }), '/admin');
  assert.equal(getMockReturnPath(student, { pathname: '//example.invalid' }), '/dashboard');
  assert.equal(getMockReturnPath(student, { pathname: '/login' }), '/dashboard');
  assert.equal(getMockReturnPath(student, { pathname: '/mypage', search: {} }), '/mypage');
});

test('server project state decides what a student sees, and only members see a confirmed team', () => {
  const section = { id: '3', course_name: '자료구조', section_number: '01' };
  const timetable = { entries: [{ id: 1, course_name: '자료 구조', day: 'MON', start: '09:00', end: '10:30' }], share_consent: true };
  const base = {
    id: 7, section_id: '3', title: '1차', matching_type: 'auto', status: 'open', team_size: 2, min_meeting_minutes: 60,
    joined: false, run_id: null, run_status: null, confirmed_run_id: null, was_target: false, target_count: null,
  };
  const open = toStudentProject({ project: base, section, timetable, teams: [], userId: student.id });
  assert.equal(open.auto.eligible, true);
  assert.equal(open.isParticipating, true);

  const window = { day: 'WED', start: '16:00', end: '17:30', minutes: 90 };
  const team = {
    id: 11, project_id: 7, number: 1, weekly_common_minutes: 90, meeting_slots: [window], common_windows: [window],
    members: [{ user_id: student.id, display_name: '학생' }, { user_id: 'u-other', display_name: '다른 학생' }],
  };
  const confirmed = { ...base, status: 'confirmed', run_id: 5, run_status: 'confirmed', confirmed_run_id: 5, was_target: true, target_count: 2 };
  const mine = toStudentProject({ project: confirmed, section, timetable, teams: [team], userId: student.id });
  assert.equal(getMyTeamSelection([mine], { projectId: '7' }).team, team);
  assert(getRecommendedSlots(team, 60).every((slot) => team.common_windows.includes(slot)));
  const stranger = toStudentProject({ project: confirmed, section, timetable, teams: [team], userId: 'u-stranger' });
  assert.equal(getMyTeamSelection([stranger], { teamId: '11' }).denied, true);

  assert.equal(getJoinedProject('7', [section], [base]).success, true);
  assert.equal(getJoinedProject('7', [], [base]).error.code, 'FORBIDDEN');
});

test('image validation rejects unsupported signatures, empty files and size or resolution limits', async () => {
  const png = new Blob([Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)]);
  assert.equal((await inspectImageFile(png)).mimeType, 'image/png');
  assert.match((await inspectImageFile(new Blob([]))).error, /비어/);
  assert.match((await inspectImageFile(new Blob(['text'], { type: 'image/png' }))).error, /지원하지 않는 형식/);
  assert.match((await inspectImageFile(new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]))).error, /10MB/);
  assert.match(getImageDimensionError(199, 200), /너무 작/);
  assert.match(getImageDimensionError(5000, 5000), /너무 큽/);
  assert.equal(getImageDimensionError(200, 200), '');
});

test('relative source imports resolve with filesystem casing', () => {
  const root = fileURLToPath(new URL('../src/', import.meta.url));
  const sourceFiles = new Set(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name)));
  for (const file of sourceFiles) {
    if (!/\.jsx?$/.test(file)) continue;
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)) {
      const target = resolve(dirname(file), specifier);
      assert([target, target + '.js', target + '.jsx'].some((path) => sourceFiles.has(path)), file + ' → ' + specifier);
    }
  }
});

test('semester follows the Korean academic calendar', () => {
  assert.equal(currentSemester(new Date(2026, 2, 2)).id, '2026-1');
  assert.equal(currentSemester(new Date(2026, 7, 31)).id, '2026-1');
  assert.equal(currentSemester(new Date(2026, 10, 30)).label, '2026학년도 2학기');
  assert.equal(currentSemester(new Date(2027, 0, 15)).id, '2026-2'); // 겨울방학은 전년도 2학기
});

test('meeting calendar file repeats weekly on the chosen day in Korean time', () => {
  const ics = buildMeetingIcs({ title: '1차, 1팀 회의', day: 'MON', start: '16:00', end: '17:00' }, new Date(2026, 10, 30)); // 월요일
  assert.match(ics, /DTSTART;TZID=Asia\/Seoul:20261130T160000/);
  assert.match(ics, /DTEND;TZID=Asia\/Seoul:20261130T170000/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=15/);
  assert.ok(ics.includes('SUMMARY:1차\\, 1팀 회의')); // 쉼표는 \, 로 이스케이프
});
