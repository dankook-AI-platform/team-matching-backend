import { Link, useOutletContext } from 'react-router';
import PageFrame from '../components/PageFrame';
import RegistrationStepper from '../components/RegistrationStepper';

export default function TimetableRegistrationCompletePage() {
  const { completion } = useOutletContext();

  if (!completion) {
    return (
      <PageFrame title="시간표 등록 완료">
        <p>이번 등록 세션에서 완료한 정보가 없습니다.</p>
        <Link className="button" to="/timetable/upload" replace>시간표 이미지 업로드</Link>
      </PageFrame>
    );
  }

  return (
    <div className="timetable-registration">
      <RegistrationStepper currentStep={4} />
      <PageFrame title="시간표 임시 등록 완료">
        <p className="registration-intro">시연용 시간표를 현재 탭에 임시 저장했습니다. 새로고침하면 초기화됩니다.</p>
        <p>등록된 과목 {completion.courses}개 · 수업 시간 블록 {completion.blocks}개</p>
        <div className="review-actions">
          <Link className="button button--secondary" to="/timetable">내 시간표</Link>
          <Link className="button" to="/dashboard">대시보드</Link>
        </div>
      </PageFrame>
    </div>
  );
}
