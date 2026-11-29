import { useState } from 'react';
import { Link } from 'react-router';
import CourseSectionInfo from '../CourseSectionInfo';
import EmptyState from '../EmptyState';
import PageFrame from '../PageFrame';
import { ProjectStatusBadge, ProjectTypeBadge } from '../ProjectBadges';
import { runStatusLabels } from '../../mocks/matchingService';

export const coursePath = (id) => '/admin/courses/' + id;
export const projectPath = (sectionId, projectId) => coursePath(sectionId) + '/projects/' + projectId;

export function AdminPageHeading({ title, description, children }) {
  return (
    <PageFrame title={title}>
      <div className="my-timetable-header">
        <p className="registration-intro">{description}</p>
        {children}
      </div>
    </PageFrame>
  );
}

export function AdminAccessMessage({ title = '접근 권한이 없습니다', to = '/admin/courses', backLabel = '내 수업 관리', children }) {
  return (
    <PageFrame title={title}>
      <p className="registration-intro" role="alert">{children ?? '이 수업·분반을 관리할 권한이 있는 계정만 열 수 있습니다.'}</p>
      <div className="managed-course__actions"><Link className="button button--secondary" to={to}>{backLabel}</Link></div>
    </PageFrame>
  );
}

export function AdminSummary({ label, items }) {
  return (
    <dl className="course-project-summary admin-metrics" aria-label={label}>
      {items.map(([name, value, unit]) => (
        <div className="card" key={name}><dt>{name}</dt><dd>{value}{unit}</dd></div>
      ))}
    </dl>
  );
}

export function AdminCourseCards({ courses, nextPath = '', button = '수업 관리' }) {
  if (!courses.length) {
    return (
      <EmptyState message="관리 중인 수업이 없습니다.">
        <Link className="button button--secondary dashboard-panel__action" to="/admin/courses/new">수업 개설</Link>
      </EmptyState>
    );
  }
  return (
    <ul className="my-courses-list" role="list">
      {courses.map(({ section, students, timetableCount, projects, ongoingCount }) => {
        const percentage = students.length ? Math.round(100 * timetableCount / students.length) : 0;
        return (
          <li key={section.id} className="card my-course-card">
            <h2>{section.course_name}</h2>
            <CourseSectionInfo section={section} showName={false} showDetails />
            <dl className="course-section-info">
              <div><dt>참여 학생</dt><dd>{students.length}명</dd></div>
              <div><dt>시간표 등록</dt><dd>{timetableCount}명 ({percentage}%)</dd></div>
              <div><dt>전체 팀플</dt><dd>{projects.length}개</dd></div>
              <div><dt>진행 중인 팀플</dt><dd>{ongoingCount}개</dd></div>
            </dl>
            <Link className="button button--secondary" to={coursePath(section.id) + nextPath}>{button}</Link>
          </li>
        );
      })}
    </ul>
  );
}

// 코드가 밖으로 퍼졌을 때: 새 코드를 만들면 예전 코드는 바로 못 쓴다 (이미 참여한 학생은 그대로)
function ReissueInvite({ onReissue, onDone }) {
  const [days, setDays] = useState('');

  async function reissue() {
    if (!window.confirm('새 초대 코드를 발급할까요? 지금 코드는 더 이상 쓸 수 없습니다.')) return;
    const response = await onReissue(days ? Number(days) : null);
    onDone(response.success ? { label: '새 초대 코드를 발급했습니다.' } : { label: response.error.message, error: true });
  }

  return (
    <div className="course-page__heading admin-controls">
      <label>코드 유효 기간
        <select value={days} onChange={(event) => setDays(event.target.value)}>
          <option value="">만료 없음</option>
          <option value="1">1일</option>
          <option value="7">7일</option>
          <option value="30">30일</option>
        </select>
      </label>
      <button className="button button--secondary" type="button" onClick={reissue}>새 코드 발급</button>
    </div>
  );
}

export function InviteCodePanel({ code, expiresAt, onReissue }) {
  const [feedback, setFeedback] = useState(null);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback({ label: '초대 코드를 복사했습니다.' });
    } catch {
      setFeedback({ label: '클립보드에 복사할 수 없습니다. 코드를 선택해 직접 복사해 주세요.', error: true });
    }
  }

  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="invite-code-title">
      <h2 id="invite-code-title">수업 초대 코드</h2>
      {code ? (
        <>
          <div className="course-page__heading">
            <code className="admin-invite-code">{code}</code>
            <span className="course-status-badge">사용 가능</span>
            <button className="button button--secondary" type="button" onClick={copyCode}>코드 복사</button>
          </div>
          <p className="registration-intro">
            학생에게 이 초대 코드를 전달하면 로그인 후 수업에 참여할 수 있습니다.
            {' '}{expiresAt ? '만료: ' + new Date(expiresAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '만료 없음'}
          </p>
          {onReissue && <ReissueInvite onReissue={onReissue} onDone={setFeedback} />}
          {feedback && <p className={feedback.error ? 'registration-error' : 'registration-intro'} role={feedback.error ? 'alert' : 'status'}>{feedback.label}</p>}
        </>
      ) : <EmptyState message="등록된 초대 코드가 없습니다." />}
    </section>
  );
}

export function AdminProjectList({ items, action = '팀플 관리', suffix = '', showMatchingLink = false, emptyMessage = '등록된 팀플이 없습니다.' }) {
  if (!items.length) return <EmptyState message={emptyMessage} />;
  return (
    <ul className="course-projects__grid" role="list">
      {items.map(({ project, section, run }) => (
        <li className="card course-project-card" key={run?.id ?? project.id}>
          <div className="course-page__heading">
            <ProjectTypeBadge type={project.matching_type} />
            <ProjectStatusBadge project={project} />
          </div>
          <div>
            <h3>{project.title}</h3>
            <p className="course-page__note">{section.course_name} {section.section_number}분반</p>
          </div>
          <AdminProjectFacts project={project} />
          <div className="course-page__heading">
            <Link className="button button--secondary" to={projectPath(section.id, project.id) + suffix + (run ? '?run=' + run.id : '')}>{action}</Link>
            {showMatchingLink && <Link className="button button--secondary" to={projectPath(section.id, project.id) + '/matching'}>매칭 설정</Link>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AdminProjectFacts({ project }) {
  const recruit = project.matching_type === 'recruit';
  const count = recruit ? project.applicant_count : project.autoTargetCount ?? project.eligibleCount;
  const countLabel = recruit ? '참여 신청 인원' : project.autoTargetCount == null ? '현재 조건 충족' : '실행 당시 매칭 대상';
  return (
    <dl className="course-section-info">
      <div><dt>{countLabel}</dt><dd>{count}명</dd></div>
      <div><dt>팀 최대 인원</dt><dd>{project.team_size}명</dd></div>
      <div><dt>매칭 작업</dt><dd>{runStatusLabels[project.runStatus] ?? '실행 전'}</dd></div>
      <div><dt>관리자 확정</dt><dd>{project.isConfirmed ? '확정 완료' : project.runStatus === 'done' ? '확정 대기' : '미확정'}</dd></div>
    </dl>
  );
}
