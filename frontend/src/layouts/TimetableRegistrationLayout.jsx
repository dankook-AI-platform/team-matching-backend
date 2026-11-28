import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { createReviewDraft } from '../timetable/timetableValidation';

export default function TimetableRegistrationLayout() {
  const [image, setImage] = useState(null);
  const [result, setResult] = useState(null);
  const [draft, setDraft] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [completion, setCompletion] = useState(null);

  useEffect(() => {
    if (!dirty) return;

    function warnOnUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }

    function warnOnLink(event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const destination = new URL(link.href);
      if (destination.origin !== window.location.origin) return;
      const path = destination.pathname;
      if (path === '/timetable/upload' || path === '/timetable/upload/result') return;
      if (!window.confirm('페이지를 벗어나면 저장하지 않은 시간표 수정 내용이 사라집니다. 이동할까요?')) {
        event.preventDefault();
      }
    }

    window.addEventListener('beforeunload', warnOnUnload);
    document.addEventListener('click', warnOnLink, true);
    return () => {
      window.removeEventListener('beforeunload', warnOnUnload);
      document.removeEventListener('click', warnOnLink, true);
    };
  }, [dirty]);

  function clearResult() {
    setResult(null);
    setDraft([]);
    setDirty(false);
    setCompletion(null);
  }

  function receiveResult(recognized) {
    setResult(recognized);
    setDraft(createReviewDraft(recognized.entries));
    setDirty(false);
    setCompletion(null);
  }

  function updateDraft(update) {
    setDraft(update);
    setDirty(true);
  }

  function complete(summary) {
    clearResult();
    setImage(null);
    setCompletion(summary);
  }

  return (
    <Outlet context={{ image, setImage, result, draft, dirty, completion, clearResult, receiveResult, updateDraft, complete }} />
  );
}
