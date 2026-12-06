import { formatTimestamp } from './utils/time';
import { Clock, ExternalLink, ChevronRight, Trash2 } from 'lucide-react';

export default function ApiCard({ api, status, avgResponseTime, lastChecked, onClick, onDelete }) {
  const isUp = status === 'UP';
  const isUnknown = status === 'UNKNOWN';

  return (
    <div className="relative group">
      <button
        onClick={onClick}
        className="w-full text-left bg-surface border border-border rounded-xl p-5 hover:border-accent/50 hover:bg-elevated transition-all duration-150 group focus:outline-none focus:ring-2 focus:ring-accent/40"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-slate-100 text-sm leading-tight truncate group-hover:text-accent transition-colors">
              {api.name}
            </h3>
            <div className="flex items-center gap-1.5 mt-1.5">
              <ExternalLink className="w-3 h-3 text-muted shrink-0" />
              <span className="text-xs text-muted truncate font-mono">{api.url}</span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted group-hover:text-accent transition-colors shrink-0 mt-0.5 mr-8" />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isUnknown
                  ? 'bg-muted'
                  : isUp
                  ? 'bg-up dot-up'
                  : 'bg-down dot-down'
              }`}
            />
            <span
              className={`text-xs ${
                isUnknown ? 'text-muted' : `font-bold tracking-widest uppercase ${isUp ? 'text-up' : 'text-down'}`
              }`}
            >
              {isUnknown ? 'Not checked yet' : status}
            </span>
          </div>

          {!isUnknown && (
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-muted leading-none mb-1">Latency</p>
                <p
                  className={`text-sm font-semibold tabular ${
                    avgResponseTime > 1000
                      ? 'text-down'
                      : avgResponseTime > 400
                      ? 'text-warn'
                      : 'text-slate-200'
                  }`}
                >
                  {avgResponseTime > 0 ? `${avgResponseTime}ms` : '—'}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs text-muted leading-none mb-1">Checked</p>
                <div className="flex items-center gap-1 justify-end">
                  <Clock className="w-3 h-3 text-muted" />
                  <p className="text-sm font-medium text-slate-300 tabular">
                    {formatTimestamp(lastChecked)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete ${api.name}`}
        title="Delete"
        className="absolute top-4 right-4 w-7 h-7 rounded-lg flex items-center justify-center text-muted hover:text-down hover:bg-down/10 transition-colors focus:outline-none focus:ring-2 focus:ring-down/40"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
