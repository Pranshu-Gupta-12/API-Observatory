import Dialog from './Dialog';

export default function ConfirmDeleteDialog({ api, onCancel, onConfirm }) {
  return (
    <Dialog title={`Delete ${api.name}?`} onClose={onCancel}>
      <p className="text-sm text-muted mb-5">
        It stops being monitored and its whole check history is removed. This cannot be undone.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2.5 rounded-lg border border-border text-sm text-muted hover:text-slate-200 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 py-2.5 rounded-lg bg-down hover:bg-down/90 text-white text-sm font-semibold transition-colors"
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}
