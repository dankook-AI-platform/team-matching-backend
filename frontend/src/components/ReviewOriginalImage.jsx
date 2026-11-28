import { useState } from 'react';
import { ImagePreview } from './ImageUpload';
import ReviewDialog from './ReviewDialog';
import useImagePreview from '../timetable/useImagePreview';

export default function ReviewOriginalImage({ image }) {
  const preview = useImagePreview(image);
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="card review-panel review-original" aria-labelledby="review-original-title">
      <h2 id="review-original-title">원본 시간표 이미지</h2>
      {preview?.url ? (
        <>
          <ImagePreview file={image} url={preview.url} />
          <button className="button button--secondary" type="button" onClick={() => setExpanded(true)}>
            이미지 확대 보기
          </button>
          {expanded && (
            <ReviewDialog title="원본 시간표 이미지 확대" onClose={() => setExpanded(false)} wide>
              <img className="review-dialog__image" src={preview.url} alt="확대한 원본 시간표 이미지" />
            </ReviewDialog>
          )}
        </>
      ) : preview?.error ? (
        <p className="registration-error" role="alert">{preview.error}</p>
      ) : (
        <p className="registration-intro" role="status">{image ? '원본 이미지를 불러오는 중입니다.' : '원본 이미지가 없습니다.'}</p>
      )}
    </section>
  );
}
