import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getMockReturnPath, mockAccount, mockCourseOperators } from '../src/mocks/auth.js';
import { reconcileTimetableLinks } from '../src/mocks/courseInviteService.js';
import { getStudentCourseProjects } from '../src/mocks/courseProjectService.js';
import { initialCourseMemberships, mockCourseInvites, mockCourseManagers, mockSections, sampleStudents } from '../src/mocks/courses.js';
import { mockMatchingRuns, mockTeams } from '../src/mocks/matchingFixtures.js';
import { completeMatchingRun, confirmMatchingRun, createMatchingRun, getMatchingTargets } from '../src/mocks/matchingService.js';
import { mockApplications, mockProjects } from '../src/mocks/projects.js';
import { getStudentDashboard } from '../src/mocks/studentDashboard.js';
import { getMyTeamSelection, getRecommendedSlots } from '../src/mocks/teamService.js';
import { getImageDimensionError, inspectImageFile } from '../src/timetable/imageUpload.js';

const [owner, anotherOwner] = mockCourseOperators;

test('protected login restores compatible deep links and ignores invalid or incompatible paths', () => {
  assert.equal(getMockReturnPath(mockAccount, { pathname: '/projects/2/teams' }), '/projects/2/teams');
  assert.equal(getMockReturnPath(owner, { pathname: '/admin/results', search: '?view=all' }), '/admin/results?view=all');
  assert.equal(getMockReturnPath(owner, { pathname: '/matching-runs/204' }), '/matching-runs/204');
  assert.equal(getMockReturnPath(mockAccount, { pathname: '/admin/results' }), '/dashboard');
  assert.equal(getMockReturnPath(owner, { pathname: '/timetable' }), '/admin');
  assert.equal(getMockReturnPath(mockAccount, { pathname: '//example.invalid' }), '/dashboard');
  assert.equal(getMockReturnPath(mockAccount, { pathname: '/login' }), '/dashboard');
  assert.equal(getMockReturnPath(mockAccount, { pathname: '/mypage', search: {} }), '/mypage');
});

test('a rename, deletion or replacement clears only obsolete timetable links', () => {
  const section = mockSections[0];
  const enrollment = { section_id: section.id };
  const membership = { enrollments: [enrollment], sectionLinks: [{ entry_id: 42, section_id: section.id }] };
  const renamed = [{ id: 42, course_name: '별도 과목' }];
  const replacement = [{ id: 43, course_name: section.course_name }];
  const sameCourse = [{ id: 42, course_name: section.course_name, start: '10:00' }];
  assert.equal(reconcileTimetableLinks(membership, sameCourse, mockSections), membership);
  for (const entries of [renamed, replacement, []]) {
    const result = reconcileTimetableLinks(membership, entries, mockSections);
    assert.equal(result.enrollments, membership.enrollments);
    assert.deepEqual(result.sectionLinks, []);
    assert.deepEqual(reconcileTimetableLinks(result, sameCourse, mockSections).sectionLinks, []);
  }
});

test('seeded relations have unique IDs and refer to existing records', () => {
  const sectionIds = new Set(mockSections.map(({ id }) => id));
  const projects = new Map(mockProjects.map((project) => [project.id, project]));
  const runs = new Map(mockMatchingRuns.map((run) => [run.id, run]));
  assert.equal(sectionIds.size, mockSections.length);
  assert.equal(projects.size, mockProjects.length);
  assert.equal(runs.size, mockMatchingRuns.length);
  assert.equal(new Set(mockTeams.map(({ id }) => id)).size, mockTeams.length);
  for (const [code, sectionId] of mockCourseInvites) {
    if (code !== 'UNAVAILABLE-DEMO') assert(sectionIds.has(sectionId));
  }
  for (const sectionId of mockCourseManagers.keys()) assert(sectionIds.has(sectionId));
  for (const [email, membership] of initialCourseMemberships) {
    assert(membership.enrollments.every(({ section_id }) => sectionIds.has(section_id)));
    const entries = (sampleStudents.get(email)?.timetable ?? getStudentDashboard({ email }).timetable)?.entries ?? [];
    assert.equal(reconcileTimetableLinks(membership, entries, mockSections), membership);
  }
  for (const { timetable } of sampleStudents.values()) {
    assert.equal(new Set(timetable.entries.map(({ id }) => id)).size, timetable.entries.length);
    assert(timetable.entries.every(({ start, end }) => start < end));
  }
  for (const project of projects.values()) assert.equal(project.owner_id, mockCourseManagers.get(project.section_id));
  for (const { project_id, user_id } of mockApplications) {
    const sectionId = projects.get(project_id).section_id;
    assert(initialCourseMemberships.get(user_id).enrollments.some(({ section_id }) => section_id === sectionId));
  }
  for (const run of runs.values()) {
    assert(projects.has(run.project_id));
    const participants = new Set(run.participants.map(({ user_id }) => user_id));
    assert.equal(participants.size, run.participants.length);
    assert(run.participants.every(({ user_id }) => initialCourseMemberships.has(user_id)));
    assert(!['running', 'queued'].includes(run.status));
    const assigned = (run.teams ?? []).flatMap(({ members }) => members.map(({ user_id }) => user_id));
    assert.equal(new Set(assigned).size, assigned.length);
    assert(assigned.every((id) => participants.has(id)));
  }
  for (const team of mockTeams) {
    const run = runs.get(team.matching_run_id);
    assert.equal(run.project_id, team.project_id);
    assert.equal(run.status, 'confirmed');
    assert.equal(projects.get(team.project_id).status, 'confirmed');
  }
});

test('failed work can be retried, then only assigned members can see the confirmed team', () => {
  const project = mockProjects.find(({ id }) => id === 7);
  const section = mockSections.find(({ id }) => id === project.section_id);
  const roster = [
    { id: mockAccount.email, name: mockAccount.name, hasTimetable: true, shareConsent: false },
    { id: 'sample-student-1', name: '시연 학생', hasTimetable: false, shareConsent: false },
  ];
  const targets = getMatchingTargets(project, roster, mockApplications);
  assert(targets.every(({ included }) => included));
  const started = createMatchingRun({ project, runs: mockMatchingRuns, targets, scenario: 'success' });
  const running = { ...started.run, status: 'running' };
  assert.equal(createMatchingRun({ project, runs: [...mockMatchingRuns, running], targets, scenario: 'success' }).error.code, 'RUN_ACTIVE');
  assert.equal(completeMatchingRun(running, 'result-failure').status, 'failed');
  const done = completeMatchingRun(running, 'success');
  const before = { sections: [section], user: mockAccount, timetable: { entries: [], share_consent: false }, projects: [project], runs: [done], teams: [] };
  assert.equal(getMyTeamSelection(getStudentCourseProjects(before), { projectId: '7' }).team, undefined);
  const confirmed = confirmMatchingRun({ project, runId: done.id, runs: [done], teams: mockTeams });
  const after = { ...before, projects: [{ ...project, status: 'confirmed' }], runs: [confirmed.run], teams: confirmed.teams };
  const team = getMyTeamSelection(getStudentCourseProjects(after), { projectId: '7' }).team;
  assert.equal(team.members.length, 2);
  assert(getRecommendedSlots(team, 60).every((slot) => team.common_windows.includes(slot)));
  assert.equal(getMyTeamSelection(getStudentCourseProjects({ ...after, user: anotherOwner }), { teamId: String(team.id) }).denied, true);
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
