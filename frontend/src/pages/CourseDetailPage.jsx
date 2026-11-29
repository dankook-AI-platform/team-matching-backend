import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import CourseProjectList from '../components/CourseProjectList';
import CourseSectionInfo, { CourseStatusBadge } from '../components/CourseSectionInfo';
import PageFrame from '../components/PageFrame';
import { getCourseAccess } from '../mocks/courseProjectService';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { useMockCourseProjects } from '../mocks/MockProjectParticipationProvider';
import { describeSection } from '../timetable/timetableManagement';

function CourseProjectSummary({ projects }) {
  const total = projects.length;
  const participating = projects.filter(({ isParticipating }) => isParticipating).length;
  const confirmed = projects.reduce((count, { myTeams }) => count + myTeams.length, 0);

  return (
    <dl className="course-project-summary" aria-label="수업별 팀플 요약">
      <div className="card"><dt>전체 팀플</dt><dd>{total}개</dd></div>
      <div className="card"><dt>내가 참여 중인 팀플</dt><dd>{participating}개</dd></div>
      <div className="card"><dt>내가 배정받은 확정 팀</dt><dd>{confirmed}개</dd></div>
    </dl>
  );
}

function LeaveCourseButton({ section }) {
  const { leaveCourse } = useMockCourseMembership();
  const navigate = useNavigate();

  async function leave() {
    if (!window.confirm(describeSection(section) + '에서 나갈까요? 아직 매칭 전인 팀플 신청도 함께 취소됩니다.')) return;
    const response = await leaveCourse(section.id);
    if (response.success) navigate('/courses', { replace: true });
    else window.alert(response.error.message);
  }

  return (
    <div>
      <button className="button button--secondary" type="button" onClick={leave}>수업 나가기</button>
    </div>
  );
}

export default function CourseDetailPage() {
  const { sectionId } = useParams();
  const [searchParams] = useSearchParams();
  const { joinedSections, projects, sections } = useMockCourseProjects();
  const { section, error } = getCourseAccess(sectionId, joinedSections, sections);

  if (!section) {
    const requiresJoining = error === 'not-joined';
    return (
      <PageFrame title={requiresJoining ? '수업에 참여해야 합니다' : '수업을 찾을 수 없습니다'}>
        <p className="registration-intro">
          {requiresJoining ? '이 분반에 참여한 학생만 수업 상세와 팀플 목록을 확인할 수 있습니다.' : '내 수업 목록에서 수업·분반을 다시 선택해 주세요.'}
        </p>
        <div className="managed-course__actions">
          <Link className="button button--secondary" to="/courses">내 수업으로 돌아가기</Link>
          {requiresJoining && <Link className="button" to="/courses/join">수업 참여</Link>}
        </div>
      </PageFrame>
    );
  }

  const listFailed = searchParams.get('mock') === 'projects-error';
  const sectionProjects = projects.filter(({ section_id }) => section_id === sectionId);
  return (
    <div className="course-page">
      <nav className="registration-breadcrumb" aria-label="현재 페이지 경로">
        <Link to="/courses">내 수업</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{describeSection(section)}</span>
      </nav>
      <header className="card course-detail-header">
        <Link className="button button--secondary course-detail-header__back" to="/courses">
          <ArrowLeft size={16} aria-hidden="true" /> 내 수업으로 돌아가기
        </Link>
        <div className="course-page__heading">
          <h1>{section.course_name}</h1>
          <CourseStatusBadge />
        </div>
        <CourseSectionInfo section={section} showName={false} />
        <LeaveCourseButton section={section} />
      </header>
      {listFailed ? (
        <section className="card course-page__panel" aria-labelledby="course-projects-error">
          <h2 id="course-projects-error">팀플 목록을 불러오지 못했습니다</h2>
          <p className="registration-intro" role="alert">목록을 다시 불러오거나 내 수업 목록으로 돌아가세요.</p>
          <div className="managed-course__actions">
            <Link className="button" to={'/courses/' + section.id} replace>다시 시도</Link>
            <Link className="button button--secondary" to="/courses">내 수업</Link>
          </div>
        </section>
      ) : (
        <>
          <CourseProjectSummary projects={sectionProjects} />
          <CourseProjectList key={section.id} projects={sectionProjects} />
        </>
      )}
    </div>
  );
}
