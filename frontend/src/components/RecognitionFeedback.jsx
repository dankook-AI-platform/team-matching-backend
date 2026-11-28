import { LoaderCircle } from 'lucide-react';

export function RecognitionLoading() {
  return (
    <div className="recognition-feedback" role="status">
      <LoaderCircle className="recognition-feedback__spinner" size={30} aria-hidden="true" />
      <strong>시간표를 분석하고 있습니다.</strong>
      <p>잠시만 기다려 주세요.</p>
      <p className="recognition-feedback__status">Mock 분석 중</p>
    </div>
  );
}

export function RecognitionFailure({ message, onRetry, onReplace, onBack }) {
  return (
    <div className="recognition-feedback">
      <div role="alert">
        <strong>시간표 인식 실패</strong>
        <p className="registration-error">{message}</p>
      </div>
      <div className="registration-actions">
        <button className="button" type="button" onClick={onRetry}>다시 시도</button>
        <button className="button button--secondary" type="button" onClick={onReplace}>이미지 변경</button>
        <button className="button button--secondary" type="button" onClick={onBack}>이전 화면으로 돌아가기</button>
      </div>
    </div>
  );
}
