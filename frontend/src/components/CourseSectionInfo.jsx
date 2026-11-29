import { mockSemester } from '../mocks/studentDashboard';
import { dayLabels } from './timetableLayout';

export function CourseStatusBadge() {
  return <span className="course-status-badge">참여 중</span>;
}

export default function CourseSectionInfo({ section, showName = true, showDetails = false }) {
  const [year, term] = (section.semester ?? mockSemester.id).split('-');
  return (
    <dl className="course-section-info">
      {showName && <div><dt>과목명</dt><dd>{section.course_name}</dd></div>}
      <div><dt>분반</dt><dd>{section.section_number}분반</dd></div>
      <div><dt>학기</dt><dd>{year}학년도 {term}학기</dd></div>
      {showDetails && section.instructor && <div><dt>담당 교수</dt><dd>{section.instructor}</dd></div>}
      {showDetails && section.day && <div><dt>수업시간</dt><dd>{dayLabels[section.day]} {section.start}–{section.end}</dd></div>}
      {showDetails && section.room && <div><dt>강의실</dt><dd>{section.room}</dd></div>}
    </dl>
  );
}
