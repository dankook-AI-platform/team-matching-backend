import { useEffect, useRef, useState } from 'react';
import { recognitionFailureMessage, recognizeTimetableMock } from '../mocks/timetableRecognition';

const idle = { status: 'idle', error: '' };

export default function useTimetableRecognition(onSuccess) {
  const [recognition, setRecognition] = useState(idle);
  const request = useRef(null);

  useEffect(() => () => request.current?.abort(), []);

  async function start(image, { simulateFailure } = {}) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setRecognition({ status: 'loading', error: '' });

    try {
      const response = await recognizeTimetableMock(image, { signal: controller.signal, simulateFailure });
      if (controller.signal.aborted) return;
      if (response.success) {
        onSuccess(response.data);
      } else {
        setRecognition({ status: 'failed', error: response.error.message });
      }
    } catch {
      if (!controller.signal.aborted) {
        setRecognition({ status: 'failed', error: recognitionFailureMessage });
      }
    } finally {
      request.current = null;
    }
  }

  function reset() {
    request.current?.abort();
    setRecognition(idle);
  }

  return { ...recognition, start, reset };
}
