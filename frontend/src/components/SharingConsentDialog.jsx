import { useMockTimetable } from '../mocks/MockTimetableProvider';
import ReviewDialog from './ReviewDialog';

export default function SharingConsentDialog({ onClose }) {
  const { timetable, setShareConsent } = useMockTimetable();
  const nextConsent = !timetable.share_consent;

  return (
    <ReviewDialog title="시간표 공유 설정" onClose={onClose}>
      <p>동의하면 저장된 과목을 기준으로 이 계정이 자동형 매칭 대상에 포함될 수 있습니다. 해당 매칭에서는 시간표를 공통 가용시간 계산에 사용합니다.</p>
      <p>다른 학생에게 표시되는 정보는 본인에게 확정된 팀의 구성과 공통시간 및 추천 회의시간입니다.</p>
      <p>이 탭에서만 임시 적용됩니다. 동의 변경은 이후 시작하는 매칭에 적용되며, 이미 시작한 작업과 확정 팀은 당시 결과를 사용합니다.</p>
      <div className="review-actions">
        <button className="button button--secondary" type="button" onClick={onClose}>닫기</button>
        <button className="button" type="button" onClick={() => {
          setShareConsent(nextConsent);
          onClose();
        }}>{nextConsent ? '동의' : '동의 철회'}</button>
      </div>
    </ReviewDialog>
  );
}
