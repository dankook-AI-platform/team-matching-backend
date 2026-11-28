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
