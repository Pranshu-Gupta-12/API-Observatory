import { X, ExternalLink, Hash, Clock } from 'lucide-react';
import { formatTimestamp, formatTime } from './utils/time';
import ResponseChart from './ResponseChart';

function StatusBadge({ code }) {
  const isOk = code >= 200 && code < 400;
  const isWarn = code === 429 || (code >= 400 && code < 500);
  const color = isOk ? 'text-up bg-up/10' : isWarn ? 'text-warn bg-warn/10' : 'text-down bg-down/10';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold tabular ${color}`}>
      {code}
    </span>
  );
}

function LatencyBadge({ ms }) {
  const color = ms > 1000 ? 'text-down' : ms > 400 ? 'text-warn' : 'text-up';
  return <span className={`text-xs font-semibold tabular ${color}`}>{ms}ms</span>;
}

export default function DetailPanel({ api, logs, analytics, onClose }) {

  const sorted = [...logs].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );

  const latestLog = sorted[0];

  const isUnchecked = !latestLog;
  const status = isUnchecked
    ? 'Not checked yet'
    : latestLog.status_code >= 200 && latestLog.status_code < 400
    ? 'UP'
    : 'DOWN';

  const avgResponseTime =
    logs.length > 0
      ? Math.round(
          logs.reduce(
            (sum, log) => sum + log.response_time_ms,
            0
          ) / logs.length
        )
      : 0;

  const isUp = status === 'UP';

  return (
    <div className="fixed inset-0 z-40 flex" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-panel-title"
        className="panel-enter w-full max-w-lg bg-surface border-l border-border flex flex-col h-full overflow-hidden">
        <div className="flex items-start justify-between p-5 border-b border-border shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isUnchecked ? 'bg-muted' : isUp ? 'bg-up dot-up' : 'bg-down dot-down'
                }`}
              />
              <span
                className={`text-xs ${
                  isUnchecked ? 'text-muted' : `font-bold tracking-widest uppercase ${isUp ? 'text-up' : 'text-down'}`
                }`}
              >
                {status}
              </span>
            </div>
            <h2 id="detail-panel-title" className="font-semibold text-slate-100 text-base truncate">{api.name}</h2>
            <a
              href={api.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 mt-1 text-xs text-muted hover:text-accent transition-colors group"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span className="font-mono truncate">{api.url}</span>
            </a>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-slate-200 hover:bg-elevated transition-colors ml-3 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 p-5 border-b border-border shrink-0">
          <div className="bg-obsidian rounded-lg p-3 border border-border">
            <p className="text-xs text-muted uppercase tracking-widest mb-1">Avg Latency</p>
            {isUnchecked ? (
              <p className="text-xl font-bold tabular text-slate-100">—</p>
            ) : (
              <p className={`text-xl font-bold tabular ${avgResponseTime > 1000 ? 'text-down' : avgResponseTime > 400 ? 'text-warn' : 'text-up'}`}>
                {avgResponseTime}ms
              </p>
            )}
          </div>
          <div className="bg-obsidian rounded-lg p-3 border border-border">
            <p className="text-xs text-muted uppercase tracking-widest mb-1">Log Count</p>
            <p className="text-xl font-bold tabular text-slate-100">{logs.length}</p>
          </div>
          <div className="bg-obsidian rounded-lg p-3 border border-border">
            <p className="text-xs text-muted uppercase tracking-widest mb-1">Uptime (24h)</p>
            <p className="text-xl font-bold tabular text-slate-100">
              {analytics?.uptimePercentage24h != null ? `${analytics.uptimePercentage24h}%` : '—'}
            </p>
          </div>
        </div>

        <div className="p-5 border-b border-border shrink-0">
          {isUnchecked ? (
            <p className="text-sm text-muted">Results appear here after the first check.</p>
          ) : (
            <ResponseChart logs={logs} />
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-muted uppercase tracking-widest mb-3">
              Recent Logs
            </p>
            <div className="space-y-2">
              {sorted.map((log) => (
                <div
                  key={log.id}
                  className="bg-obsidian border border-border rounded-lg px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Hash className="w-3 h-3 text-muted" />
                      <StatusBadge code={log.status_code} />
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <Clock className="w-3 h-3 text-muted shrink-0" />
                      <span className="text-xs text-muted tabular truncate">
                        {formatTime(new Date(log.created_at).getTime())}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <LatencyBadge ms={log.response_time_ms} />
                    <span className="text-xs text-muted/60 tabular">{formatTimestamp(new Date(log.created_at).getTime())}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
