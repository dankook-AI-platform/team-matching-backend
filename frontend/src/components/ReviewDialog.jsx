import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

export default function ReviewDialog({ title, onClose, wide = false, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={wide ? 'card review-dialog review-dialog--wide' : 'card review-dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="review-dialog__header">
        <h2 id={titleId}>{title}</h2>
        <button className="button button--secondary review-dialog__close" type="button" aria-label="닫기" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="review-dialog__body">{children}</div>
    </dialog>
  );
}
