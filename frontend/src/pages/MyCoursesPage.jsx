import { Link } from 'react-router';
import CourseSectionInfo, { CourseStatusBadge } from '../components/CourseSectionInfo';
import EmptyState from '../components/EmptyState';
import PageFrame from '../components/PageFrame';
import { useMockCourseMembership } from '../mocks/MockCourseMembershipProvider';
import { getSectionProjects } from '../mocks/courseProjectService';
import { useMockProjectData } from '../mocks/MockProjectParticipationProvider';

export default function MyCoursesPage() {
  const { joinedSections } = useMockCourseMembership();
  const { projects } = useMockProjectData();

  return (
    <div className="course-page">
      <PageFrame title="내 수업">
        <div className="my-timetable-header">
          <div>
            <p className="registration-intro">참여 중인 수업과 수업별 팀플을 확인하세요.</p>
            <p className="my-courses-count">참여 중인 수업 {joinedSections.length}개</p>
          </div>
          <Link className="button" to="/courses/join">수업 참여</Link>
        </div>
      </PageFrame>
      {joinedSections.length ? (
        <ul className="my-courses-list" role="list">
          {joinedSections.map((section) => {
            const projectCount = getSectionProjects(section.id, projects).length;
            return (
              <li key={section.id}>
                <Link className="card my-course-card" to={'/courses/' + section.id}>
                  <div className="course-page__heading">
                    <h2>{section.course_name}</h2>
                    <CourseStatusBadge />
                  </div>
                  <CourseSectionInfo section={section} showName={false} />
                  <p className="registration-intro">연결된 팀플 {projectCount}개</p>
                  <span className="button button--secondary">수업 상세 보기</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <section className="card course-page__panel">
          <EmptyState message="아직 참여한 수업이 없습니다.">
            <p>교수자 또는 관리자에게 전달받은 초대 코드를 입력하여 수업에 참여해 보세요.</p>
            <Link className="button my-timetable-empty__actions" to="/courses/join">수업 참여</Link>
          </EmptyState>
        </section>
      )}
    </div>
  );
}
