import { useLayoutEffect, useRef } from 'react';
import Icon from './Icon.jsx';

export default function Dialog({ title, onClose, saving, children, className }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('input')?.focus();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className={className} aria-labelledby="dialog-title" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" disabled={saving} onClick={onClose} aria-label="Close">
          <Icon name="close" size={22} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
