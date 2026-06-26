import { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
import { Plus, Radio, RefreshCw } from 'lucide-react';
import MetricBar from './MetricBar';
import ApiCard from './ApiCard';
import AddApiModal from './AddApiModal';
import DetailPanel from './DetailPanel';

export default function App() {
  const [apis, setApis] = useState([]);
  const [selectedApi, setSelectedApi] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [serviceLogs, setServiceLogs] = useState({});
  useEffect(() => {
    fetchServices();
  }, []);

  

  async function fetchLogs(serviceId) {
  try {
    const response = await axios.get(
      `http://localhost:3000/api/services/${serviceId}/logs`
    );

    console.log("LOGS RESPONSE:", response.data);

    setServiceLogs((prev) => ({
      ...prev,
      [serviceId]: response.data.data.logs,
    }));
  } catch (error) {
    console.error(error);
  }
}

async function fetchServices() {
  try {
    const response = await axios.get(
      "http://localhost:3000/api/services"
    );

    const data = response.data.data;

    setApis(data);

    data.forEach((service) => {
      fetchLogs(service.id);
    });
  } catch (error) {
    console.error(error);
  }

}


  console.log(serviceLogs);
  const derivedApis = apis.map((api) => {
  const apiLogs = serviceLogs[api.id] || [];

  if (apiLogs.length === 0) {
    return {
      ...api,
      status: 'UNKNOWN',
      avgResponseTime: 0,
      lastChecked: null,
    };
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

  async function handleAddApi(name, url) {
  try {
    const response = await axios.post(
      "http://localhost:3000/api/services",
      {
        name,
        url,
      }
    );

    console.log(response.data);

    await fetchServices();

    setShowAddModal(false);
  } catch (error) {
    console.error(error);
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
              />
            ))}
          </div>
        )}
      </main>

      {showAddModal && (
        <AddApiModal onClose={() => setShowAddModal(false)} onAdd={handleAddApi} />
      )}

      {selectedApi && (
        <DetailPanel
          api={selectedDerived || selectedApi}
          logs={serviceLogs[selectedApi.id] || []}
          onClose={() => setSelectedApi(null)}
        />
      )}
    </div>
  );
}
