import { useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import { AdminPageHeading, projectPath } from '../../components/admin/AdminPanels';
import { getConfirmationLabel, MatchingHeader, MatchingJobStatus, RunDate, RunStatusBadge } from '../../components/admin/MatchingPanels';
import { MatchingResultSummary, MatchingTeamDetail, MatchingTeams } from '../../components/admin/MatchingResultPanels';
import EmptyState from '../../components/EmptyState';
import { ProjectTypeBadge } from '../../components/ProjectBadges';
import ReviewDialog from '../../components/ReviewDialog';
import { useMockProjectData } from '../../mocks/MockProjectParticipationProvider';
import { activeRunStatuses, runStatusLabels } from '../../mocks/matchingService';
import { summarizeMatchingResult } from '../../mocks/matchingResult';
import { useManagedMockCourses } from '../../mocks/useManagedMockCourses';
import { describeSection } from '../../timetable/timetableManagement';

export function AdminMatchingResultIndexPage() {
  const { courses } = useManagedMockCourses();
  const [sectionId, setSectionId] = useState('');
  const [status, setStatus] = useState('');
  const records = courses.flatMap(({ section, projects }) =>
    projects.flatMap((project) => project.runs.map((run) => ({ section, project, run })))
  ).sort((a, b) => b.run.id - a.run.id);
  const visible = records.filter(({ section, run, project }) => (!sectionId || section.id === sectionId) &&
    (!status || (status === 'pending' ? run.status === 'done' && !project.isConfirmed : run.status === status))
  );

  return (
    <div className="course-page">
      <AdminPageHeading title="매칭 결과" description="관리 중인 팀플의 매칭 작업을 확인하세요." />
      <section className="card course-page__panel admin-stack">
        {records.length ? (
          <>
            <div className="course-page__heading admin-controls">
              <label>수업·분반 <select value={sectionId} onChange={(event) => setSectionId(event.target.value)}>
                <option value="">전체 분반</option>
                {courses.map(({ section }) => <option value={section.id} key={section.id}>{describeSection(section)}</option>)}
              </select></label>
              <label>매칭 상태 <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">전체 상태</option><option value="pending">관리자 확정 대기</option>
                {Object.entries(runStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
              </select></label>
            </div>
            {visible.length ? (
              <div className="admin-table-scroll" role="region" aria-label="매칭 작업 목록" tabIndex={0}>
                <table className="admin-table matching-results-table">
                  <thead><tr><th scope="col">수업·분반 / 팀플</th><th scope="col">유형</th><th scope="col">실행 일시</th><th scope="col">작업 상태</th><th scope="col">관리자 확정</th><th scope="col">보기</th></tr></thead>
                  <tbody>{visible.map(({ section, project, run }) => (
                    <tr key={run.id}>
                      <th scope="row"><strong>{project.title}</strong><span>{describeSection(section)} · 작업 {run.id}</span></th>
                      <td><ProjectTypeBadge type={project.matching_type} /></td>
                      <td><RunDate value={run.started_at} /></td>
                      <td><RunStatusBadge status={run.status} /></td>
                      <td>{getConfirmationLabel(project, run)}</td>
                      <td><Link className="button button--secondary" to={projectPath(section.id, project.id) + '/results?run=' + run.id}>결과 확인</Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <EmptyState message="선택한 조건에 해당하는 매칭 작업이 없습니다." />}
          </>
        ) : <EmptyState message="등록된 매칭 작업이 없습니다." />}
      </section>
    </div>
  );
}

function ResultContent({ section, project, run }) {
  const { confirmMatching, reopenProject } = useMockProjectData();
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const submitted = useRef(false);
  const summary = summarizeMatchingResult(run);
  const canConfirm = run.status === 'done' && !project.isConfirmed && summary.teams.length > 0
    && !project.runs.some(({ status }) => activeRunStatuses.includes(status));
  const settingsPath = projectPath(section.id, project.id) + '/matching';

  async function confirm() {
    if (submitted.current) return;
    submitted.current = true;
    const result = await confirmMatching(section.id, project.id, run.id);
    setError(result.error?.message ?? null);
    setDialog(null);
  }

  if (!run.teams) {
    return (
      <>
        <MatchingJobStatus run={run} />
        <div><Link className="button button--secondary" to={settingsPath}>팀 매칭 설정</Link></div>
      </>
    );
  }

  const belowMinimum = summary.teams.length - summary.qualifying;
  return (
    <>
      <p className="review-notice">
        학생들이 확정한 시간표와 개인 일정으로 계산한 편성안입니다. 확정하기 전에는 학생에게 보이지 않습니다.
      </p>
      <p className="registration-intro">실행 조건 · 팀 최대 {run.conditions.team_size}명 · 최소 연속 회의시간 {run.conditions.min_meeting_minutes}분</p>
      <MatchingResultSummary run={run} summary={summary} />
      <MatchingTeams teams={summary.teams} onSelect={setDialog} />
      <section className="card course-page__panel admin-stack">
        <h2>미배정 및 제외 학생</h2>
        <p className="registration-intro">
          {summary.unassigned.length ? '미배정 · ' + summary.unassigned.map(({ display_name }) => display_name).join(', ') : '매칭 대상 중 미배정 학생이 없습니다.'}
        </p>
        {run.excluded == null ? <p className="registration-intro">이 매칭 기록에는 제외 학생 명단이 없습니다.</p> : (
          run.excluded.length ? (
            <ul className="matching-excluded">{run.excluded.map(({ user_id, display_name, reasons }) => (
              <li key={user_id}>{display_name} · {reasons.join(', ')}</li>
            ))}</ul>
          ) : <p className="registration-intro">매칭 대상에서 제외된 학생이 없습니다.</p>
        )}
      </section>
      {belowMinimum > 0 && <p className="review-notice">최소 연속 회의시간을 충족하지 못한 팀이 {belowMinimum}개 있습니다. 확정 전에 팀별 결과를 확인해 주세요.</p>}
      {error && <p className="registration-error" role="alert">{error}</p>}
      <div className="course-page__heading">
        {!project.isConfirmed && <Link className="button button--secondary" to={settingsPath}>팀 매칭 설정</Link>}
        {canConfirm && (
          <button className="button" type="button" onClick={() => {
            submitted.current = false;
            setError(null);
            setDialog('confirm');
          }}>매칭 결과 확정</button>
        )}
        {run.preview && run.status === 'done' && <p className="review-notice">모집 중에 미리 본 편성입니다. 확정하면 모집이 마감됩니다.</p>}
        {run.status === 'confirmed' && <p className="registration-intro" role="status">확정이 완료되었습니다. 참여 학생은 본인의 팀과 추천 회의시간을 확인할 수 있습니다.</p>}
        {run.status === 'confirmed' && (
          <button className="button button--secondary" type="button" onClick={async () => {
            if (!window.confirm('확정을 취소하고 재편성할까요? 학생들에게 보이던 팀과 팀원 평가가 사라지고, 이 결과를 다시 확정하거나 새로 매칭할 수 있습니다.')) return;
            const response = await reopenProject(project.id);
            setError(response.success ? null : response.error.message);
          }}>확정 취소 · 재편성</button>
        )}
      </div>
      {dialog === 'confirm' && (
        <ReviewDialog title="매칭 결과 최종 확정" onClose={() => setDialog(null)}>
          <p>{project.title}</p>
          <dl className="course-section-info">
            <div><dt>대상 / 배정 / 미배정</dt><dd>{run.participants.length}명 / {summary.assigned}명 / {summary.unassigned.length}명</dd></div>
            <div><dt>생성된 팀</dt><dd>{summary.teams.length}팀</dd></div>
            <div><dt>회의시간 충족 / 미충족</dt><dd>{summary.qualifying}팀 / {belowMinimum}팀</dd></div>
          </dl>
          <p>확정하면 학생에게 본인의 팀 배정과 추천 회의시간이 공개됩니다. 확정 이후에는 팀 배정을 변경할 수 없습니다.</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={() => setDialog(null)}>취소</button>
            <button className="button" type="button" onClick={confirm}>최종 확정</button>
          </div>
        </ReviewDialog>
      )}
      {dialog && dialog !== 'confirm' && (
        <ReviewDialog title={dialog.number + '팀 상세'} onClose={() => setDialog(null)} wide>
          <MatchingTeamDetail team={dialog} minimumMinutes={run.conditions.min_meeting_minutes} />
        </ReviewDialog>
      )}
    </>
  );
}

export function AdminMatchingResultPage() {
  const { project, section } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const path = projectPath(section.id, project.id);
  const selected = params.get('run');
  const run = project.runs.find(({ id }) => String(id) === (selected ?? String(project.runId)));
  const readError = params.get('mock') === 'read-error';

  return (
    <div className="course-page">
      <MatchingHeader section={section} project={project} title="팀 매칭 결과" run={readError ? undefined : run} />
      {(readError || (selected != null && !run)) ? (
        <section className="card course-page__panel admin-stack">
          <p className="registration-error" role="alert">{readError ? '매칭 작업을 불러오지 못했습니다.' : '이 팀플의 매칭 작업을 찾을 수 없습니다.'}</p>
          <div><Link className="button button--secondary" to={path + '/results' + (run ? '?run=' + run.id : '')} replace>다시 조회</Link></div>
        </section>
      ) : (
        <>
          {project.runs.length > 1 && (
            <section className="card course-page__panel admin-controls">
              <label>매칭 작업 선택 <select value={run?.id ?? ''} onChange={(event) => setParams({ run: event.target.value })}>
                {[...project.runs].reverse().map((item) => (
                  <option value={item.id} key={item.id}>작업 {item.id} · {runStatusLabels[item.status]} · {getConfirmationLabel(project, item)}</option>
                ))}
              </select></label>
            </section>
          )}
          {run ? <ResultContent key={run.id} section={section} project={project} run={run} /> : (
            <section className="card course-page__panel">
              <EmptyState message="등록된 매칭 작업이 없습니다.">
                <Link className="button button--secondary dashboard-panel__action" to={path + '/matching'}>팀 매칭 설정</Link>
              </EmptyState>
            </section>
          )}
        </>
      )}
    </div>
  );
}
