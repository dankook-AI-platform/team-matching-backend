import { Link } from 'react-router';
import { getMyParticipationLabel } from '../projects/projectStatus';
import { describeSection } from '../timetable/timetableManagement';
import { ProjectStatusBadge, ProjectTypeBadge } from './ProjectBadges';

const deadlineFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

export function ProjectDeadline({ value }) {
  return <time dateTime={value}>{deadlineFormat.format(new Date(value))}</time>;
}

export default function ProjectCard({ project, personal = false }) {
  const { auto, myTeams } = project;

  return (
    <li className={personal ? 'card course-project-card project-card--personal' : 'card course-project-card'}>
      <div className="course-page__heading">
        <ProjectTypeBadge type={project.matching_type} />
        <ProjectStatusBadge project={project} />
      </div>
      <div className="project-card__title">
        <h3>{project.title}</h3>
        {personal && <p className="course-page__note">{describeSection(project.section)}</p>}
      </div>
      <dl className="course-section-info">
        <div><dt>팀 최대 인원</dt><dd>{project.team_size}명</dd></div>
        {personal ? (
          <div><dt>나의 참여 상태</dt><dd>{getMyParticipationLabel(project)}</dd></div>
        ) : auto ? (
          <>
            {auto.targetCount != null && (
              <>
                <div><dt>매칭 당시 대상 인원</dt><dd>{auto.targetCount}명</dd></div>
                <div><dt>매칭 당시 나의 대상 여부</dt><dd>{auto.wasTarget ? '포함' : '미포함'}</dd></div>
              </>
            )}
            <div><dt>내 시간표</dt><dd>{auto.hasCourse ? '해당 과목 등록됨' : auto.hasTimetable ? '해당 과목 미등록' : '시간표 미등록'}</dd></div>
            <div><dt>시간표 공유</dt><dd>{auto.shareConsent ? '동의' : '미동의'}</dd></div>
            <div><dt>현재 내 매칭 대상 조건</dt><dd>{auto.eligible ? '충족' : '미충족'}</dd></div>
          </>
        ) : (
          <>
            <div><dt>참여 신청 인원</dt><dd>{project.applicant_count}명</dd></div>
            <div><dt>나의 참여 신청</dt><dd>{project.applied ? '신청 완료' : '미신청'}</dd></div>
          </>
        )}
        {project.deadline && (
          <div><dt>신청 마감</dt><dd><ProjectDeadline value={project.deadline} /></dd></div>
        )}
        <div>
          <dt>나의 확정 팀</dt>
          <dd>{myTeams.length ? myTeams.map(({ number }) => number + '팀').join(', ') : '확정된 내 팀 없음'}</dd>
        </div>
      </dl>
      {!personal && auto && !auto.eligible && (
        <p className="course-page__note">자동형 매칭 대상이 되려면 해당 과목을 시간표에 등록하고 시간표 공유에 동의해야 합니다.</p>
      )}
      <div className="course-page__heading project-card__actions">
        <Link className="button button--secondary" to={'/projects/' + project.id} aria-label={project.title + ' 상세 보기'}>상세 보기</Link>
        {personal && myTeams.length > 0 && <Link className="button" to={'/projects/' + project.id + '/teams'}>내 팀 확인</Link>}
      </div>
    </li>
  );
}
