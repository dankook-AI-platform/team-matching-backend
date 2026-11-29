import { useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { AdminSummary, projectPath } from '../../components/admin/AdminPanels';
import { MatchingHeader, MatchingJobStatus, MatchingTargetTable } from '../../components/admin/MatchingPanels';
import ReviewDialog from '../../components/ReviewDialog';
import { useMockProjectData } from '../../mocks/MockProjectParticipationProvider';
import { expectedTeamSizes } from '../../mocks/matchingResult';
import { activeRunStatuses, getMatchingTargets } from '../../mocks/matchingService';
import { matchingTypeLabels } from '../../projects/projectStatus';

export default function AdminMatchingSettingsPage() {
  const { section, project, students } = useOutletContext();
  const { applications, startMatching } = useMockProjectData();
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const submitted = useRef(false);
  const targets = getMatchingTargets(project, students, applications);
  const included = targets.filter((student) => student.included);
  const excludedCount = targets.length - included.length;
  const recruit = project.matching_type === 'recruit';
  const sizes = expectedTeamSizes(included.length, project.team_size);
  const run = project.runs.find(({ id }) => id === project.runId);
  const active = project.runs.some(({ status }) => activeRunStatuses.includes(status));
  const resultPath = projectPath(section.id, project.id) + '/results';
  const timetableCount = (recruit ? included : targets).filter(({ hasTimetable }) => hasTimetable).length;
  const items = recruit ? [
    ['참여 신청', included.length, '명'], ['신청자 시간표 등록', timetableCount, '명'],
    ['신청자 시간표 미등록', included.length - timetableCount, '명'], ['매칭 대상', included.length, '명'],
  ] : [
    ['전체 수강생', targets.length, '명'], ['시간표 등록', timetableCount, '명'],
    ['공유 동의', targets.filter(({ shareConsent }) => shareConsent).length, '명'],
    ['매칭 대상', included.length, '명'], ['매칭 제외', excludedCount, '명'],
  ];

  async function begin(preview = false) {
    if (submitted.current) return;
    submitted.current = true;
    const result = await startMatching(section.id, project.id, preview);
    setError(result.error?.message ?? null);
    setDialog(null);
  }

  return (
    <div className="course-page">
      <MatchingHeader section={section} project={project} title="팀 매칭 설정" run={run} />
      {run && <MatchingJobStatus run={run} />}
      {run && (run.status === 'done' || project.isConfirmed) && (
        <section className="card course-page__panel admin-stack">
          <p className="registration-intro">{project.isConfirmed ? '이 팀플의 팀 배정이 확정되었습니다.' : '팀 편성 예시가 생성되었습니다. 결과를 검토한 뒤 확정하세요.'}</p>
          <div><Link className="button" to={resultPath + '?run=' + run.id}>결과 확인</Link></div>
        </section>
      )}
      <section className="card course-page__panel admin-stack">
        <h2>현재 매칭 대상 요약</h2>
        <p className="registration-intro">
          {recruit
            ? '이 분반의 신청 학생이 대상입니다. 시간표를 등록하지 않은 신청자도 대상에 포함됩니다.'
            : '이 분반에 참여한 학생 중 해당 과목을 시간표에 등록하고 공유에 동의한 학생이 대상입니다.'}
        </p>
        <AdminSummary label="현재 매칭 대상" items={items} />
        <div><button className="button button--secondary" type="button" onClick={() => setDialog('targets')}>대상·제외 학생 확인</button></div>
      </section>
      <section className="card course-page__panel admin-stack">
        <h2>매칭 조건 및 예상 팀 구성</h2>
        <p className="registration-intro">팀플 생성 시 저장한 조건으로 실행합니다. 예상 팀 구성은 현재 대상 인원으로 계산합니다.</p>
        <dl className="course-section-info">
          <div><dt>최대 팀 인원</dt><dd>{project.team_size}명</dd></div>
          <div><dt>최소 연속 회의시간</dt><dd>{project.min_meeting_minutes}분</dd></div>
          <div><dt>예상 팀 수</dt><dd>{sizes.length}팀</dd></div>
          <div><dt>예상 팀별 인원</dt><dd>{sizes.length ? sizes.join(' · ') + '명' : '대상 부족'}</dd></div>
        </dl>
        {sizes.length > 0 && <p className="registration-intro">최대 인원 안에서 팀별 인원 차이는 1명 이내입니다.</p>}
        {!active && !project.isConfirmed && (
          <div className="course-page__heading admin-controls">
            <button className="button" type="button" disabled={included.length < 2} onClick={() => {
              submitted.current = false;
              setError(null);
              setDialog('run');
            }}>{run ? '새 매칭 작업 실행' : '팀 매칭 실행'}</button>
            {project.status === 'open' && (
              <button className="button button--secondary" type="button" disabled={included.length < 2} onClick={() => {
                if (!window.confirm('모집을 닫지 않고 지금 신청한 학생으로 편성을 미리 볼까요? 결과를 확정하면 그때 모집이 마감됩니다.')) return;
                submitted.current = false;
                setError(null);
                begin(true);
              }}>미리 매칭 (모집 유지)</button>
            )}
          </div>
        )}
        {!project.isConfirmed && included.length < 2 && <p className="registration-error">매칭 대상 학생이 2명 이상이어야 합니다.</p>}
        {error && <p className="registration-error" role="alert">{error}</p>}
      </section>
      <section className="card course-page__panel admin-stack">
        <h2>매칭 기준</h2>
        <p className="registration-intro">백엔드는 평일 09:00~21:00을 30분 단위로 나누고 수업과 개인 일정이 겹치는 슬롯을 제외합니다. 팀 인원 균형과 공통 가용시간을 고려하며, 팀원 전원이 비는 연속 구간 중 최소 회의시간을 충족하는 구간을 추천합니다.</p>
        <p className="registration-intro">AI 인식은 시간표 입력에 사용합니다. 팀 구성에는 사용자가 확인해 저장한 시간표와 매칭 최적화 알고리즘을 사용합니다.</p>
        <p className="registration-intro">공통 가능 시간이 가장 적은 팀의 시간이 최대가 되도록 편성합니다 (월~금 09:00~21:00, 30분 단위). 실제 시간표 최적화는 백엔드에서 수행합니다.</p>
      </section>
      {dialog === 'targets' && (
        <ReviewDialog title="현재 매칭 대상·제외 학생" onClose={() => setDialog(null)} wide>
          <MatchingTargetTable targets={targets} recruit={recruit} />
        </ReviewDialog>
      )}
      {dialog === 'run' && (
        <ReviewDialog title="팀 매칭 실행 확인" onClose={() => setDialog(null)}>
          <p>{project.title} · {matchingTypeLabels[project.matching_type]}</p>
          <dl className="course-section-info">
            <div><dt>대상 / 제외</dt><dd>{included.length}명 / {excludedCount}명</dd></div>
            <div><dt>팀 최대 인원</dt><dd>{project.team_size}명</dd></div>
            <div><dt>최소 연속 회의시간</dt><dd>{project.min_meeting_minutes}분</dd></div>
            <div><dt>예상 팀 수</dt><dd>{sizes.length}팀</dd></div>
          </dl>
          <p>학생에게는 관리자가 최종 확정한 팀 배정과 회의시간만 공개됩니다.</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={() => setDialog(null)}>취소</button>
            <button className="button" type="button" onClick={begin}>실행 확인</button>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}
