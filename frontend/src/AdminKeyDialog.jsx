import { useState } from 'react';
import Dialog from './Dialog';

// Asks the owner for the admin key. Only the owner can add or delete APIs.
// `error` explains why it is asking again, e.g. after the backend rejected a key.
export default function AdminKeyDialog({ error, onCancel, onSubmit }) {
  const [key, setKey] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    if (key.trim()) onSubmit(key.trim());
  }

  return (
    <Dialog title="Admin key" onClose={onCancel}>
      <form onSubmit={handleSubmit}>
        <p className="text-sm text-muted mb-4">
          Adding and deleting APIs is limited to the owner. Enter the admin key; this browser will
          remember it.
        </p>
        {error && (
          <p role="alert" className="text-xs text-down mb-3">
            {error}
          </p>
        )}
        <label htmlFor="admin-key" className="sr-only">
          Admin key
        </label>
        <input
          id="admin-key"
          type="password"
          autoFocus
          autoComplete="current-password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className="w-full bg-obsidian border border-border rounded-lg px-4 py-2.5 text-sm text-slate-100 font-mono outline-none focus:border-accent mb-5"
        />
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-lg border border-border text-sm text-muted hover:text-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-sm font-semibold transition-colors"
          >
            Continue
          </button>
        </div>
      </form>
    </Dialog>
  );
}
