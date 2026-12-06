import { useState, useMemo, useEffect } from 'react';
import { AlertCircle, Loader2, Plus, Radio, RefreshCw, X } from 'lucide-react';
import {
  ApiError,
  createService,
  deleteService,
  getAdminKey,
  getServiceLogs,
  listServices,
  onServerWaking,
  saveAdminKey,
} from './api/client';
import MetricBar from './MetricBar';
import ApiCard from './ApiCard';
import AddApiModal from './AddApiModal';
import DetailPanel from './DetailPanel';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import AdminKeyDialog from './AdminKeyDialog';

export default function App() {
  const [apis, setApis] = useState([]);
  const [selectedApi, setSelectedApi] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [serviceLogs, setServiceLogs] = useState({});
  const [serviceAnalytics, setServiceAnalytics] = useState({});
  // The banner's error: { message, canRetry }. Retry reloads the dashboard, so it is only
  // offered when loading failed because the server could not be reached.
  const [error, setError] = useState(null);
  const [apiToDelete, setApiToDelete] = useState(null);
  // An add or delete waiting for the owner to enter the admin key.
  const [actionNeedingKey, setActionNeedingKey] = useState(null);
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => onServerWaking(setServerWaking), []);

  useEffect(() => {
    fetchServices();
  }, []);

  async function fetchLogs(serviceId) {
    try {
      const { logs, analytics } = await getServiceLogs(serviceId);
      setServiceLogs((prev) => ({ ...prev, [serviceId]: logs }));
      setServiceAnalytics((prev) => ({ ...prev, [serviceId]: analytics }));
    } catch (err) {
      showLoadError(err);
    }
  }

  async function fetchServices() {
    try {
      const data = await listServices();
      setApis(data);
      setError(null);
      data.forEach((service) => fetchLogs(service.id));
    } catch (err) {
      showLoadError(err);
    }
  }

  function showLoadError(err) {
    setError({ message: err.message, canRetry: err.status === null });
  }

  const derivedApis = apis.map((api) => {
    const apiLogs = serviceLogs[api.id] || [];

    if (apiLogs.length === 0) {
      return { ...api, status: 'UNKNOWN', avgResponseTime: 0, lastChecked: null };
    }

    const latestLog = apiLogs[0];

    return {
      ...api,
      status: latestLog.uptime_status,
      avgResponseTime: latestLog.response_time_ms,
      lastChecked: latestLog.created_at,
    };
  });

  const metrics = useMemo(() => {
    const up = derivedApis.filter((a) => a.status === 'UP').length;
    const down = derivedApis.filter((a) => a.status === 'DOWN').length;
    const allTimes = derivedApis.filter((a) => a.avgResponseTime > 0);
    const avg =
      allTimes.length > 0
        ? Math.round(allTimes.reduce((s, a) => s + a.avgResponseTime, 0) / allTimes.length)
        : 0;
    return { total: apis.length, up, down, avgResponseTime: avg };
  }, [derivedApis]);

  // Runs an add or delete and settles once it is done. Asks for the admin key first if
  // none is stored, and again if the backend rejects the stored one (the client forgets
  // it on a 401). Rejects with the action's error, or with a 401 if the owner cancels
  // the key prompt.
  function runAdminAction(action) {
    return new Promise((resolve, reject) => attemptAdminAction({ action, resolve, reject }));
  }

  async function attemptAdminAction(pending) {
    if (!getAdminKey()) {
      setActionNeedingKey(pending);
      return;
    }
    try {
      pending.resolve(await pending.action());
    } catch (err) {
      if (err.status === 401) setActionNeedingKey({ ...pending, rejection: err });
      else pending.reject(err);
    }
  }

  function handleAdminKey(key) {
    const pending = actionNeedingKey;
    setActionNeedingKey(null);
    saveAdminKey(key);
    attemptAdminAction(pending);
  }

  function handleCancelAdminKey() {
    const pending = actionNeedingKey;
    setActionNeedingKey(null);
    pending.reject(pending.rejection ?? new ApiError('An admin key is needed to add or delete APIs.', 401));
  }

  // The add form waits on this: it stays open and shows the error if it rejects.
  // Resolves with the created API (its `redirectsTo` drives the form's redirect warning).
  function handleAddApi(name, url) {
    return runAdminAction(async () => {
      const created = await createService(name, url);
      await fetchServices();
      return created;
    });
  }

  async function handleConfirmDelete() {
    const api = apiToDelete;
    setApiToDelete(null);
    try {
      await runAdminAction(async () => {
        await deleteService(api.id);
        setSelectedApi((selected) => (selected?.id === api.id ? null : selected));
        await fetchServices();
      });
    } catch (err) {
      setError({ message: err.message, canRetry: false });
    }
  }

  async function handleRefresh() {
    await fetchServices();
  }

  const selectedDerived = selectedApi
    ? derivedApis.find((a) => a.id === selectedApi.id)
    : null;

  return (
    <div className="min-h-screen bg-obsidian">
      <header className="border-b border-border bg-surface/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center">
              <Radio className="w-4 h-4 text-accent" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-slate-100 text-sm tracking-tight">
                API Observatory
              </span>
              <span className="hidden sm:inline text-xs text-muted border border-border rounded px-1.5 py-0.5 font-mono">
                v0.1
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian border border-border">
              <span className="w-1.5 h-1.5 rounded-full bg-up dot-up" />
              <span className="text-xs text-muted tabular">
                {metrics.up}/{metrics.total} operational
              </span>
            </div>

            <button
              onClick={handleRefresh}
              title="Refresh timestamps"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-slate-200 hover:bg-elevated border border-border transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add API</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-7">
          <h1 className="text-xl font-bold text-slate-100 leading-tight">
            Endpoint Health
          </h1>
          <p className="text-sm text-muted mt-1">
            Real-time monitoring across all registered APIs
          </p>
        </div>

        {serverWaking && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-slate-200"
          >
            <Loader2 className="w-4 h-4 text-accent shrink-0 animate-spin" />
            <p>Waking up the server (free hosting), this can take up to a minute.</p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-down/30 bg-down/10 px-4 py-3 text-sm text-slate-200"
          >
            <AlertCircle className="w-4 h-4 text-down shrink-0 mt-0.5" />
            <p className="flex-1">{error.message}</p>
            {error.canRetry && (
              <button
                onClick={handleRefresh}
                className="text-xs font-semibold text-slate-200 border border-border rounded-lg px-2.5 py-1 hover:bg-elevated transition-colors"
              >
                Retry
              </button>
            )}
            <button
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-muted hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <MetricBar
          total={metrics.total}
          up={metrics.up}
          down={metrics.down}
          avgResponseTime={metrics.avgResponseTime}
        />

        {derivedApis.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-14 h-14 rounded-2xl bg-elevated border border-border flex items-center justify-center mb-4">
              <Radio className="w-7 h-7 text-muted" />
            </div>
            <h2 className="text-base font-semibold text-slate-300 mb-1">No APIs registered</h2>
            <p className="text-sm text-muted max-w-xs mb-6">
              Add your first endpoint to start monitoring its health and latency.
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Register First API
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {derivedApis.map((api) => (
              <ApiCard
                key={api.id}
                api={api}
                status={api.status}
                avgResponseTime={api.avgResponseTime}
                lastChecked={api.lastChecked}
                onClick={() => {
                  setSelectedApi(api);
                  fetchLogs(api.id);
                }}
                onDelete={() => setApiToDelete(api)}
              />
            ))}
          </div>
        )}
      </main>

      {showAddModal && (
        <AddApiModal onClose={() => setShowAddModal(false)} onAdd={handleAddApi} />
      )}

      {apiToDelete && (
        <ConfirmDeleteDialog
          api={apiToDelete}
          onCancel={() => setApiToDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      {actionNeedingKey && (
        <AdminKeyDialog
          error={actionNeedingKey.rejection?.message}
          onCancel={handleCancelAdminKey}
          onSubmit={handleAdminKey}
        />
      )}

      {selectedApi && (
        <DetailPanel
          api={selectedDerived || selectedApi}
          logs={serviceLogs[selectedApi.id] || []}
          analytics={serviceAnalytics[selectedApi.id]}
          onClose={() => setSelectedApi(null)}
        />
      )}
    </div>
  );
}
