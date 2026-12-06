import { useState } from 'react';
import { X, Plus, Link, Tag, AlertCircle, AlertTriangle } from 'lucide-react';

export default function AddApiModal({ onClose, onAdd }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [redirectsTo, setRedirectsTo] = useState(null);

  function validate() {
    const next = {};
    if (!name.trim()) next.name = 'API name is required.';
    if (!url.trim()) {
      next.url = 'Endpoint URL is required.';
    } else if (!/^https?:\/\/.+/.test(url.trim())) {
      next.url = 'URL must start with http:// or https://';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  // Stays open on a server error (bad input, duplicate URL, missing key) so it can be corrected.
  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || !validate()) return;
    setServerError(null);
    setSubmitting(true);
    let created;
    try {
      created = await onAdd(name.trim(), url.trim());
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
      return;
    }
    // The API is added either way; a redirect keeps the form open to warn about it.
    if (created?.redirectsTo) {
      setRedirectsTo(created.redirectsTo);
      return;
    }
    onClose();
  }

  function handleBackdrop(e) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={handleBackdrop}
    >
      <div className="modal-enter bg-surface border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Register New API</h2>
            <p className="text-xs text-muted mt-0.5">Start monitoring a new endpoint</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-slate-200 hover:bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          <div>
            <label className="block text-xs font-medium text-muted uppercase tracking-widest mb-2">
              API Name
            </label>
            <div className="relative">
              <Tag className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="e.g. User Auth Service"
                className={`w-full bg-obsidian border rounded-lg pl-9 pr-4 py-2.5 text-sm text-slate-100 placeholder-muted/50 outline-none transition-colors focus:border-accent ${
                  errors.name ? 'border-down' : 'border-border'
                }`}
              />
            </div>
            {errors.name && (
              <div className="flex items-center gap-1.5 mt-1.5">
                <AlertCircle className="w-3 h-3 text-down shrink-0" />
                <p className="text-xs text-down">{errors.name}</p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-muted uppercase tracking-widest mb-2">
              Endpoint URL
            </label>
            <div className="relative">
              <Link className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (errors.url) setErrors((p) => ({ ...p, url: undefined }));
                }}
                placeholder="https://api.example.com/v1/health"
                className={`w-full bg-obsidian border rounded-lg pl-9 pr-4 py-2.5 text-sm text-slate-100 placeholder-muted/50 font-mono outline-none transition-colors focus:border-accent ${
                  errors.url ? 'border-down' : 'border-border'
                }`}
              />
            </div>
            {errors.url && (
              <div className="flex items-center gap-1.5 mt-1.5">
                <AlertCircle className="w-3 h-3 text-down shrink-0" />
                <p className="text-xs text-down">{errors.url}</p>
              </div>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-down/30 bg-down/10 px-3 py-2.5"
            >
              <AlertCircle className="w-4 h-4 text-down shrink-0 mt-0.5" />
              <p className="text-xs text-slate-200">{serverError}</p>
            </div>
          )}

          {redirectsTo ? (
            <>
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2.5"
              >
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-200 space-y-1">
                  <p>Added, but this URL redirects to:</p>
                  <p className="font-mono break-all text-slate-100">{redirectsTo}</p>
                  <p className="text-muted">
                    The monitor does not follow redirects, so it will only see the redirect. To monitor the
                    final page, delete this API and add the URL above instead.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-sm font-semibold transition-colors"
              >
                Done
              </button>
            </>
          ) : (
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-border text-sm text-muted hover:text-slate-200 hover:border-elevated transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-lg bg-accent hover:bg-accent/90 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add API
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
