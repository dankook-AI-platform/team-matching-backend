import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router';
import { activeRunStatuses, runStatusLabels } from '../../mocks/matchingService';
import { describeSection } from '../../timetable/timetableManagement';
import { ProjectStatusBadge, ProjectTypeBadge } from '../ProjectBadges';
import { coursePath, projectPath } from './AdminPanels';

const runDateFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
});
const projectStateLabels = { open: '열림', closed: '닫힘', confirmed: '확정' };

export function RunDate({ value }) {
  return <time dateTime={value}>{runDateFormat.format(new Date(value))}</time>;
}

export function RunStatusBadge({ status }) {
  const tone = status === 'failed' ? 'danger' : status === 'done' ? 'pending' : 'active';
  return <span className={'project-badge project-badge--' + tone}>{runStatusLabels[status] ?? '실행 전'}</span>;
}

export function getConfirmationLabel(project, run) {
  if (run.status === 'confirmed') return '확정 완료';
  if (run.status !== 'done') return '미확정';
  return project.isConfirmed ? '다른 작업 확정' : '확정 대기';
}

export function MatchingHeader({ section, project, title, run }) {
  const path = projectPath(section.id, project.id);
  return (
    <>
      <nav className="registration-breadcrumb project-breadcrumb" aria-label="현재 페이지 경로">
        <Link to="/admin/courses">내 수업 관리</Link><span aria-hidden="true">/</span>
        <Link to={coursePath(section.id)}>{describeSection(section)}</Link><span aria-hidden="true">/</span>
        <Link to={path}>{project.title}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{title}</span>
      </nav>
      <header className="card course-detail-header">
        <Link className="button button--secondary course-detail-header__back" to={path}>팀플 상세로 돌아가기</Link>
        <h1>{title}</h1>
        <p className="registration-intro">{describeSection(section)} · {project.title}</p>
        <div className="course-page__heading">
          <ProjectTypeBadge type={project.matching_type} />
          <ProjectStatusBadge project={project} />
        </div>
        <dl className="course-section-info">
          <div><dt>프로젝트 상태</dt><dd>{projectStateLabels[project.status]}</dd></div>
          <div><dt>매칭 작업 상태</dt><dd><RunStatusBadge status={run?.status} /></dd></div>
          {run && (
            <>
              <div><dt>실행 일시 · 한국 시간</dt><dd><RunDate value={run.started_at} /></dd></div>
              <div><dt>관리자 확정 상태</dt><dd>{getConfirmationLabel(project, run)}</dd></div>
            </>
          )}
        </dl>
      </header>
    </>
  );
}

export function MatchingJobStatus({ run }) {
  const active = activeRunStatuses.includes(run.status);
  const failed = run.status === 'failed';
  if (!active && !failed) return null;
  return (
    <section className="card course-page__panel admin-stack" aria-label="매칭 작업 진행 상황">
      <div className="course-page__heading">
        {active && <LoaderCircle className="matching-spinner" size={20} aria-hidden="true" />}
        <h2>{active ? (run.status === 'queued' ? '팀 매칭 작업 대기 중' : '팀 매칭 진행 중') : '팀 매칭 실패'}</h2>
      </div>
      {active ? (
        <>
          <div className="matching-progress">
            <progress max={100} value={run.progress ?? 0} aria-label="매칭 진행률" />
            <span>{run.progress ?? 0}%</span>
          </div>
          <p className="registration-intro" role="status">
            서버에서 계산 중입니다. 다른 화면으로 이동해도 계속 진행됩니다.
          </p>
        </>
      ) : <p className="registration-error" role="alert">{run.error_message}</p>}
      <dl className="course-section-info">
        <div><dt>대상 학생</dt><dd>{run.participants.length}명</dd></div>
        <div><dt>최대 팀 인원</dt><dd>{run.conditions.team_size}명</dd></div>
        <div><dt>최소 연속 회의시간</dt><dd>{run.conditions.min_meeting_minutes}분</dd></div>
      </dl>
    </section>
  );
}

export function MatchingTargetTable({ targets, recruit }) {
  if (!targets.length) return <p>이 분반에 등록된 학생이 없습니다.</p>;
  return (
    <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="매칭 대상 학생 표">
      <table className="admin-table matching-target-table">
        <thead><tr>
          <th scope="col">학생</th><th scope="col">수업 참여</th>
          {recruit && <th scope="col">신청 여부</th>}
          <th scope="col">시간표</th><th scope="col">공유</th><th scope="col">매칭 대상</th><th scope="col">제외 사유</th>
        </tr></thead>
        <tbody>
          {targets.map(({ id, name, applied, hasTimetable, shareConsent, included, reasons }) => (
            <tr key={id}>
              <th scope="row">{name}</th><td>참여 중</td>
              {recruit && <td>{applied ? '신청' : '미신청'}</td>}
              <td>{hasTimetable ? '등록' : '미등록'}</td><td>{shareConsent ? '동의' : '미동의'}</td>
              <td><span className={included ? 'course-status-badge' : 'project-badge'}>{included ? '대상' : '제외'}</span></td>
              <td>{reasons.join(' · ') || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
