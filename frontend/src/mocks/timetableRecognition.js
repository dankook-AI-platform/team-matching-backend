const result = {
  semester: '2026-2',
  from_cache: false,
  entries: [
    { course_name: '자료구조', day: 'MON', start: '09:00', end: '10:30', room: '공학관 302', needs_review: false },
    { course_name: '자료구조', day: 'WED', start: '09:00', end: '10:30', room: null, needs_review: true },
    { course_name: '서비스 디자인', day: 'WED', start: '13:00', end: '14:30', room: '창의관 204', needs_review: false },
    { course_name: '데이터 시각화', day: 'FRI', start: '15:00', end: null, room: null, needs_review: true },
  ],
};

export const recognitionFailureMessage = '시간표를 인식하지 못했습니다. 다시 시도해 주세요.';

export function recognizeTimetableMock(image, { signal, simulateFailure = false }) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    if (!image) {
      resolve({ success: false, error: { code: 'IMAGE_EMPTY', message: '이미지가 비어 있습니다.' } });
      return;
    }

    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      if (simulateFailure) {
        resolve({ success: false, error: { code: 'AI_RECOGNITION_FAILED', message: recognitionFailureMessage } });
        return;
      }
      resolve({ success: true, data: structuredClone(result) });
    }, 2500);

    signal.addEventListener('abort', abort, { once: true });
  });
}
