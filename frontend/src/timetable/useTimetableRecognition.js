import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

const idle = { status: 'idle', error: '' };
const recognitionFailureMessage = '시간표를 인식하지 못했습니다. 다시 시도해 주세요.';

// 백엔드 /timetables/parse: Gemini가 글자를 읽고, 시간은 픽셀로 다시 계산한 초안을 돌려준다 (저장은 안 함).
export default function useTimetableRecognition(onSuccess) {
  const [recognition, setRecognition] = useState(idle);
  const request = useRef(null);

  useEffect(() => () => {
    if (request.current) request.current.cancelled = true;
  }, []);

  async function start(image) {
    if (request.current) return;
    const current = { cancelled: false };
    request.current = current;
    setRecognition({ status: 'loading', error: '' });

    const form = new FormData();
    form.append('image', image);
    const response = await api('POST', '/timetables/parse', form);
    request.current = null;
    if (current.cancelled) return;
    if (response.success) {
      setRecognition(idle);
      onSuccess(response.data);
    } else {
      setRecognition({ status: 'failed', error: response.error.message || recognitionFailureMessage });
    }
  }

  function reset() {
    if (request.current) request.current.cancelled = true;
    request.current = null;
    setRecognition(idle);
  }

  return { ...recognition, start, reset };
}
