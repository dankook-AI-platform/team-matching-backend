import { Link } from 'react-router';
import { getMyParticipationLabel, isRecruitmentOpen } from '../projects/projectStatus';
import { ProjectDeadline } from './ProjectCard';

export function MatchingReadiness({ project, hasTimetable, hasPersonalSchedule, onChangeConsent }) {
  const { auto } = project;
  return (
    <section className="card course-page__panel project-panel" aria-labelledby="matching-readiness">
      <h2 id="matching-readiness">나의 매칭 준비 상태</h2>
      <dl className="course-section-info">
        <div><dt>수업·분반 참여 · 필수</dt><dd>참여 완료</dd></div>
        <div>
          <dt>{auto ? '해당 과목 등록 · 필수' : '시간표 등록 · 권장'}</dt>
          <dd>{auto?.hasCourse ? '해당 과목 등록 완료' : auto && hasTimetable ? '해당 과목 미등록' : hasTimetable ? '등록 완료' : '시간표 미등록'}</dd>
        </div>
        <div><dt>개인 일정 · 선택</dt><dd>{hasPersonalSchedule ? '등록 완료' : '등록된 일정 없음'}</dd></div>
        {auto && <div><dt>시간표 공유 · 필수</dt><dd>{auto.shareConsent ? '동의' : '미동의'}</dd></div>}
      </dl>
      {auto ? (
        <p className="course-page__note">
          해당 과목을 시간표에 등록하고 시간표 공유에 동의하면 자동형 매칭 대상 조건을 충족합니다.
          {' '}동의 변경은 이후에 시작하는 매칭에 적용됩니다.
        </p>
      ) : (
        <p className="course-page__note">시간표 없이도 신청할 수 있습니다. 시간표가 없으면 매칭 시 남는 자리에 배정될 수 있습니다.</p>
      )}
      <div className="course-page__heading">
        {hasTimetable ? (
          <Link className="button button--secondary" to="/timetable">내 시간표</Link>
        ) : (
          <Link className="button button--secondary" to="/timetable/upload">시간표 등록</Link>
        )}
        <Link className="button button--secondary" to="/busy-intervals">개인 일정 관리</Link>
        {auto && <button className="button button--secondary" type="button" onClick={onChangeConsent}>시간표 공유 설정</button>}
      </div>
    </section>
  );
}

const runNotices = {
  queued: '매칭 작업이 대기 중입니다.',
  running: '팀 매칭이 진행 중입니다.',
  done: '팀 편성이 끝났으며 관리자의 최종 확정을 기다리고 있습니다.',
  failed: '매칭 작업에 실패했습니다. 이후 진행 상황은 수업 담당자의 안내를 확인해 주세요.',
};

function participationNotice(project) {
  if (project.myTeams.length) return '나의 팀 배정이 확정되었습니다.';
  if (project.isConfirmed) return '매칭이 확정되었으며, 이 팀플에서 배정받은 팀이 없습니다.';
  if (runNotices[project.runStatus]) return runNotices[project.runStatus];
  if (project.auto) {
    return project.auto.eligible
      ? '매칭 대상 조건을 충족했습니다. 관리자가 매칭을 시작하면 대상에 포함됩니다.'
      : '나의 매칭 준비 상태에서 필요한 조건을 확인해 주세요.';
  }
  if (project.applied) return '참여 신청이 접수되었습니다. 매칭 및 관리자 확정 후 팀이 배정됩니다.';
  if (!isRecruitmentOpen(project)) return '모집이 마감되어 참여 신청을 할 수 없습니다.';
  return '참여를 신청하면 모집형 매칭 대상에 포함됩니다.';
}

export function ProjectParticipationPanel({ project, feedback, onApply, onCancel }) {
  const { auto, myTeams } = project;
  const canApply = !project.applied && isRecruitmentOpen(project);

  return (
    <section className="card course-page__panel project-panel" aria-labelledby="project-participation">
      <h2 id="project-participation">팀플 참여 정보</h2>
      <dl className="course-section-info">
        <div><dt>팀 최대 인원</dt><dd>{project.team_size}명</dd></div>
        <div><dt>최소 회의시간 조건</dt><dd>{project.min_meeting_minutes}분</dd></div>
        {auto ? (
          <>
            {auto.targetCount != null && <div><dt>매칭 당시 대상 인원</dt><dd>{auto.targetCount}명</dd></div>}
            {project.runStatus && <div><dt>현재 매칭 대상 조건</dt><dd>{auto.eligible ? '충족' : '미충족'}</dd></div>}
          </>
        ) : (
          <>
            <div><dt>참여 신청 인원</dt><dd>{project.applicant_count}명</dd></div>
            <div><dt>모집 상태</dt><dd>{isRecruitmentOpen(project) ? '모집 중' : '모집 마감'}</dd></div>
          </>
        )}
        {project.deadline && <div><dt>신청 마감</dt><dd><ProjectDeadline value={project.deadline} /></dd></div>}
        <div><dt>나의 참여 상태</dt><dd>{getMyParticipationLabel(project)}</dd></div>
        <div><dt>나의 팀 배정</dt><dd>{myTeams.length ? myTeams.map(({ number }) => number + '팀').join(', ') : '확정된 내 팀 없음'}</dd></div>
      </dl>
      <p className="registration-intro">{participationNotice(project)}</p>
      {feedback?.error && <p className="auth-error" role="alert">{feedback.error}</p>}
      {feedback?.message && <p className="course-page__note" role="status">{feedback.message}</p>}
      {myTeams.length > 0 && <Link className="button" to={'/projects/' + project.id + '/teams'}>내 팀 확인</Link>}
      {canApply && <button className="button" type="button" onClick={onApply}>팀플 참여 신청</button>}
      {project.applied && isRecruitmentOpen(project) && (
        <button className="button button--secondary" type="button" onClick={onCancel}>신청 취소</button>
      )}
    </section>
  );
}
