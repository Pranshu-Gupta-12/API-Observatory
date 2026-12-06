import { useId } from 'react';

// A small centred dialog. `title` is also its accessible name.
export default function Dialog({ title, onClose, children }) {
  const titleId = useId();

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleBackdrop}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-enter bg-surface border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6"
      >
        <h2 id={titleId} className="text-base font-semibold text-slate-100 mb-2">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
