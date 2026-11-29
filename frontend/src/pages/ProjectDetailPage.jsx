import { ArrowLeft } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import PageFrame from '../components/PageFrame';
import { ProjectStatusBadge, ProjectTypeBadge } from '../components/ProjectBadges';
import { MatchingReadiness, ProjectParticipationPanel } from '../components/ProjectDetailPanels';
import { ProgressStepper } from '../components/RegistrationStepper';
import ReviewDialog from '../components/ReviewDialog';
import SharingConsentDialog from '../components/SharingConsentDialog';
import { useMockCourseProjects } from '../mocks/MockProjectParticipationProvider';
import { useMockPersonalSchedules } from '../mocks/MockPersonalScheduleProvider';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { getProjectStep } from '../projects/projectStatus';
import { describeSection } from '../timetable/timetableManagement';

function ProjectDetails({ project, applyToProject, cancelApplication }) {
  const { timetable } = useMockTimetable();
  const { schedules } = useMockPersonalSchedules();
  const [dialog, setDialog] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const submitted = useRef(false);
  const { auto, section } = project;
  const coursePath = '/courses/' + section.id;
  const sectionLabel = describeSection(section);

  function openApplication() {
    submitted.current = false;
    setFeedback(null);
    setDialog('apply');
  }

  async function cancel() {
    if (!window.confirm('팀플 참여 신청을 취소할까요? 모집 기간 안에는 다시 신청할 수 있습니다.')) return;
    const response = await cancelApplication(project.id);
    setFeedback(response.success ? { message: '신청을 취소했습니다.' } : { error: response.error.message });
  }

  async function confirmApplication() {
    if (submitted.current) return;
    submitted.current = true;
    const response = await applyToProject(String(project.id));
    setDialog(null);
    setFeedback(response.success
      ? { message: '팀플 참여 신청이 완료되었습니다.' }
      : { error: response.error.message });
  }

  return (
    <div className="course-page">
      <nav className="registration-breadcrumb project-breadcrumb" aria-label="현재 페이지 경로">
        <Link to="/courses">내 수업</Link><span aria-hidden="true">/</span>
        <Link to={coursePath}>{sectionLabel}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">팀플 상세</span>
      </nav>
      <header className="card course-detail-header">
        <Link className="button button--secondary course-detail-header__back" to={coursePath}>
          <ArrowLeft size={16} aria-hidden="true" /> 수업 상세로 돌아가기
        </Link>
        <p className="registration-intro">{sectionLabel}</p>
        <h1>{project.title}</h1>
        <div className="course-page__heading">
          <ProjectTypeBadge type={project.matching_type} />
          <ProjectStatusBadge project={project} />
        </div>
      </header>
      <div className="project-detail-grid">
        <div className="project-detail-grid__main">
          <section className="card course-page__panel project-panel" aria-labelledby="project-intro">
            <h2 id="project-intro">팀플 소개</h2>
            <p className="registration-intro">
              {auto
                ? '해당 수업·분반에 참여한 학생 중 과목 등록과 시간표 공유 조건을 충족한 학생을 대상으로 팀을 구성합니다.'
                : '참여를 신청한 학생을 대상으로 팀을 구성합니다. 팀 편성 결과는 관리자가 확인한 뒤 확정됩니다.'}
            </p>
          </section>
          <MatchingReadiness
            project={project}
            hasTimetable={timetable.entries.length > 0}
            hasPersonalSchedule={schedules.length > 0}
            onChangeConsent={() => setDialog('consent')}
          />
        </div>
        <ProjectParticipationPanel project={project} feedback={feedback} onApply={openApplication} onCancel={cancel} />
      </div>
      <section className="card course-page__panel project-panel project-progress" aria-labelledby="project-progress">
        <h2 id="project-progress">팀플 진행 과정</h2>
        <ProgressStepper
          currentStep={getProjectStep(project)}
          labels={[auto ? '매칭 대상 확인' : '참여 신청', '팀 매칭', '관리자 확인', '팀 배정 확정']}
          label="팀플 진행 단계"
        />
      </section>
      {dialog === 'apply' && (
        <ReviewDialog title="팀플 참여 신청" onClose={() => setDialog(null)}>
          <p>{project.title}에 참여를 신청하시겠습니까? 매칭 및 관리자 확정 과정을 거쳐 팀이 배정됩니다.</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={() => setDialog(null)}>닫기</button>
            <button className="button" type="button" onClick={confirmApplication}>신청 확인</button>
          </div>
        </ReviewDialog>
      )}
      {dialog === 'consent' && <SharingConsentDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();
  const { projects, getProjectAccess, applyToProject, cancelApplication } = useMockCourseProjects();
  const access = getProjectAccess(projectId);
  if (!access.success) {
    return (
      <PageFrame title="팀플을 볼 수 없습니다">
        <p className="registration-intro" role="alert">{access.error.message}</p>
        <div className="managed-course__actions">
          <Link className="button button--secondary" to="/courses">내 수업으로 돌아가기</Link>
          {access.error.code === 'FORBIDDEN' && <Link className="button" to="/courses/join">수업 참여</Link>}
        </div>
      </PageFrame>
    );
  }

  if (searchParams.get('mock') === 'project-error') {
    return (
      <PageFrame title="팀플 정보를 불러오지 못했습니다">
        <p className="registration-intro" role="alert">다시 시도하거나 수업 상세로 돌아가세요.</p>
        <div className="managed-course__actions">
          <Link className="button" to={'/projects/' + projectId} replace>다시 시도</Link>
          <Link className="button button--secondary" to={'/courses/' + access.data.section.id}>수업 상세로 돌아가기</Link>
        </div>
      </PageFrame>
    );
  }

  const project = projects.find(({ id }) => id === access.data.project.id);
  return <ProjectDetails key={project.id} project={project} applyToProject={applyToProject} cancelApplication={cancelApplication} />;
}
