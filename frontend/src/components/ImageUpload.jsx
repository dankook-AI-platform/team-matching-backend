import { ImageUp } from 'lucide-react';
import { useState } from 'react';
import { formatFileSize, imageAccept, imageRequirements } from '../timetable/imageUpload';

export function ImagePreview({ file, url }) {
  return (
    <figure className="image-preview">
      <img src={url} alt="선택한 시간표 이미지 미리보기" />
      <figcaption>
        <strong>{file.name}</strong>
        <span>{formatFileSize(file.size)}</span>
      </figcaption>
    </figure>
  );
}

export default function ImageUpload({ file, preview, error, onFiles, onRemove, inputRef, disabled, children }) {
  const [dragging, setDragging] = useState(false);

  function handleChange(event) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = '';
    if (files.length) onFiles(files);
  }

  function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  }

  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    onFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={imageAccept}
        aria-label="시간표 이미지 선택"
        onChange={handleChange}
        disabled={disabled}
        hidden
      />
      {children ?? (
        <div
          className="image-upload__dropzone"
          data-dragging={dragging}
          data-preview={Boolean(preview?.url)}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {preview?.url ? (
            <ImagePreview file={file} url={preview.url} />
          ) : file && !preview ? (
            <p role="status">이미지를 확인하고 있습니다.</p>
          ) : (
            <div className="image-upload__instructions">
              <ImageUp size={30} aria-hidden="true" />
              <strong>이미지를 이곳에 끌어다 놓으세요.</strong>
              <p>또는 아래 버튼을 눌러 파일을 선택하세요.</p>
              <p className="image-upload__requirements">{imageRequirements}</p>
            </div>
          )}
          <div className="registration-actions">
            <button className="button button--secondary" type="button" onClick={() => inputRef.current.click()}>
              {file ? '이미지 변경' : '파일 선택'}
            </button>
            {file && (
              <button className="button button--secondary" type="button" onClick={onRemove}>
                이미지 삭제
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p className="registration-error" role="alert">{error}</p>}
    </>
  );
}
