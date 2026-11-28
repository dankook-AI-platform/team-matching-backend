import { getProjectProgress, matchingTypeLabels } from '../projects/projectStatus';

export function ProjectTypeBadge({ type }) {
  return <span className={'project-badge project-badge--' + type}>{matchingTypeLabels[type]}</span>;
}

export function ProjectStatusBadge({ project }) {
  const { label, tone } = getProjectProgress(project);
  return <span className={tone ? 'project-badge project-badge--' + tone : 'project-badge'}>{label}</span>;
}
