import { useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import ImageUpload from '../components/ImageUpload';
import PageFrame from '../components/PageFrame';
import { RecognitionFailure, RecognitionLoading } from '../components/RecognitionFeedback';
import RegistrationStepper from '../components/RegistrationStepper';
import TimetableUploadGuide from '../components/TimetableUploadGuide';
import { missingImageMessage } from '../timetable/imageUpload';
import useImagePreview from '../timetable/useImagePreview';
import useTimetableRecognition from '../timetable/useTimetableRecognition';

export default function TimetableUploadPage() {
  const { image, setImage, result, dirty, clearResult, receiveResult } = useOutletContext();
  const navigate = useNavigate();
  const filePicker = useRef(null);
  const preview = useImagePreview(image);
  const [selectionError, setSelectionError] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const recognition = useTimetableRecognition((result) => {
    receiveResult(result);
    navigate('result');
  });
  const isLoading = recognition.status === 'loading';
  const hasFailed = recognition.status === 'failed';

  function clearSelection() {
    setSelectionError('');
    setImage(null);
    clearResult();
    recognition.reset();
  }

  function handleFiles(files) {
    if (isLoading) return;
    if (files.length !== 1) {
      setSelectionError(files.length ? '한 번에 시간표 이미지 하나만 선택할 수 있습니다.' : missingImageMessage);
      return;
    }

    if (dirty && !window.confirm('이미지를 바꾸면 저장하지 않은 수정 내용이 사라집니다. 계속할까요?')) return;
    clearSelection();
    setImage(files[0]);
  }

  function handleRemove() {
    if (dirty && !window.confirm('이미지를 삭제하면 저장하지 않은 수정 내용이 사라집니다. 계속할까요?')) return;
    clearSelection();
  }

  function handleRecognition() {
    if (isLoading) return;
    if (!preview?.url) {
      setSelectionError(preview?.error || missingImageMessage);
      return;
    }
    if (dirty && !window.confirm('다시 인식하면 저장하지 않은 수정 내용이 사라질 수 있습니다. 계속할까요?')) return;

    setSimulateFailure(false);
    recognition.start(image, { simulateFailure });
  }

  function handleCancel() {
    const message = dirty
      ? '취소하면 선택한 이미지와 저장하지 않은 수정 내용이 사라집니다. 시간표 등록을 취소할까요?'
      : '취소하면 선택한 이미지가 사라집니다. 시간표 등록을 취소할까요?';
    if ((image || dirty) && !window.confirm(message)) return;
    recognition.reset();
    navigate('/timetable');
  }

  return (
    <div className="timetable-registration">
      <nav className="registration-breadcrumb" aria-label="현재 페이지 경로">
        <Link to="/timetable">내 시간표</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">시간표 등록</span>
      </nav>

      <PageFrame title="시간표 등록">
        <p className="registration-intro">이미지를 올려 시연용 시간표 인식 결과를 확인하고 수정할 수 있습니다.</p>
      </PageFrame>

      <RegistrationStepper currentStep={isLoading || hasFailed ? 2 : 1} />

      <div className="registration-columns">
        <section className="card timetable-upload" aria-labelledby="upload-title">
          <h2 id="upload-title">이미지 업로드</h2>
          <ImageUpload
            file={image}
            preview={preview}
            error={selectionError || preview?.error}
            onFiles={handleFiles}
            onRemove={handleRemove}
            inputRef={filePicker}
            disabled={isLoading}
          >
            {isLoading ? (
              <RecognitionLoading />
            ) : hasFailed ? (
              <RecognitionFailure
                message={recognition.error}
                onRetry={handleRecognition}
                onReplace={() => filePicker.current.click()}
                onBack={recognition.reset}
              />
            ) : null}
          </ImageUpload>
        </section>

        <TimetableUploadGuide />
      </div>

      {dirty && <p className="review-notice">저장 전 다른 화면으로 이동하거나 이미지를 변경하면 수정 내용이 사라질 수 있습니다.</p>}
      <div className="registration-footer">
        {import.meta.env.DEV && (
          <label className="registration-mock-option">
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(event) => setSimulateFailure(event.currentTarget.checked)}
              disabled={isLoading}
            />
            개발 모드 · 다음 인식을 실패로 시연
          </label>
        )}
        <div className="registration-actions">
          {result && !isLoading && (
            <Link className="button button--secondary" to="result">결과 확인 계속하기</Link>
          )}
          <button className="button button--secondary" type="button" onClick={handleCancel}>취소</button>
          <button
            className="button"
            type="button"
            onClick={handleRecognition}
            disabled={!preview?.url || isLoading || hasFailed}
          >
            AI 시간표 인식 시작
          </button>
        </div>
      </div>
    </div>
  );
}
