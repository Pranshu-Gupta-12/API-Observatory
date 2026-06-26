const now = Date.now();
const mins = (n) => now - n * 60 * 1000;

export const INITIAL_APIS = [
  {
    id: 'api_001',
    name: 'User Auth Service',
    url: 'https://api.acme.io/v2/auth/token',
    createdAt: mins(14400),
  },
  {
    id: 'api_002',
    name: 'Payment Gateway',
    url: 'https://payments.acme.io/v1/charge',
    createdAt: mins(10080),
  },
  {
    id: 'api_003',
    name: 'Product Catalog',
    url: 'https://catalog.acme.io/v3/products',
    createdAt: mins(7200),
  },
  {
    id: 'api_004',
    name: 'Notification Dispatcher',
    url: 'https://notify.acme.io/v1/send',
    createdAt: mins(4320),
  },
  {
    id: 'api_005',
    name: 'Analytics Ingestion',
    url: 'https://ingest.acme.io/v2/events',
    createdAt: mins(2880),
  },
  {
    id: 'api_006',
    name: 'Search Index',
    url: 'https://search.acme.io/v1/query',
    createdAt: mins(1440),
  },
];

export const INITIAL_LOGS = {
  api_001: [
    { id: 'l001a', statusCode: 200, responseTime: 142, timestamp: mins(2) },
    { id: 'l001b', statusCode: 200, responseTime: 138, timestamp: mins(7) },
    { id: 'l001c', statusCode: 200, responseTime: 155, timestamp: mins(12) },
    { id: 'l001d', statusCode: 200, responseTime: 149, timestamp: mins(17) },
    { id: 'l001e', statusCode: 200, responseTime: 161, timestamp: mins(22) },
    { id: 'l001f', statusCode: 503, responseTime: 4821, timestamp: mins(27) },
    { id: 'l001g', statusCode: 200, responseTime: 144, timestamp: mins(32) },
    { id: 'l001h', statusCode: 200, responseTime: 136, timestamp: mins(37) },
    { id: 'l001i', statusCode: 200, responseTime: 152, timestamp: mins(42) },
    { id: 'l001j', statusCode: 200, responseTime: 147, timestamp: mins(47) },
  ],
  api_002: [
    { id: 'l002a', statusCode: 503, responseTime: 8200, timestamp: mins(1) },
    { id: 'l002b', statusCode: 503, responseTime: 9100, timestamp: mins(6) },
    { id: 'l002c', statusCode: 200, responseTime: 310, timestamp: mins(11) },
    { id: 'l002d', statusCode: 200, responseTime: 295, timestamp: mins(16) },
    { id: 'l002e', statusCode: 200, responseTime: 318, timestamp: mins(21) },
    { id: 'l002f', statusCode: 200, responseTime: 302, timestamp: mins(26) },
    { id: 'l002g', statusCode: 200, responseTime: 289, timestamp: mins(31) },
    { id: 'l002h', statusCode: 500, responseTime: 5600, timestamp: mins(36) },
    { id: 'l002i', statusCode: 200, responseTime: 307, timestamp: mins(41) },
    { id: 'l002j', statusCode: 200, responseTime: 298, timestamp: mins(46) },
  ],
  api_003: [
    { id: 'l003a', statusCode: 200, responseTime: 78, timestamp: mins(3) },
    { id: 'l003b', statusCode: 200, responseTime: 81, timestamp: mins(8) },
    { id: 'l003c', statusCode: 200, responseTime: 74, timestamp: mins(13) },
    { id: 'l003d', statusCode: 200, responseTime: 83, timestamp: mins(18) },
    { id: 'l003e', statusCode: 200, responseTime: 79, timestamp: mins(23) },
    { id: 'l003f', statusCode: 200, responseTime: 76, timestamp: mins(28) },
    { id: 'l003g', statusCode: 200, responseTime: 88, timestamp: mins(33) },
    { id: 'l003h', statusCode: 200, responseTime: 72, timestamp: mins(38) },
    { id: 'l003i', statusCode: 200, responseTime: 80, timestamp: mins(43) },
    { id: 'l003j', statusCode: 200, responseTime: 77, timestamp: mins(48) },
  ],
  api_004: [
    { id: 'l004a', statusCode: 200, responseTime: 223, timestamp: mins(4) },
    { id: 'l004b', statusCode: 200, responseTime: 231, timestamp: mins(9) },
    { id: 'l004c', statusCode: 200, responseTime: 218, timestamp: mins(14) },
    { id: 'l004d', statusCode: 200, responseTime: 245, timestamp: mins(19) },
    { id: 'l004e', statusCode: 429, responseTime: 310, timestamp: mins(24) },
    { id: 'l004f', statusCode: 200, responseTime: 228, timestamp: mins(29) },
    { id: 'l004g', statusCode: 200, responseTime: 220, timestamp: mins(34) },
    { id: 'l004h', statusCode: 200, responseTime: 235, timestamp: mins(39) },
    { id: 'l004i', statusCode: 200, responseTime: 215, timestamp: mins(44) },
    { id: 'l004j', statusCode: 200, responseTime: 240, timestamp: mins(49) },
  ],
  api_005: [
    { id: 'l005a', statusCode: 500, responseTime: 3200, timestamp: mins(1) },
    { id: 'l005b', statusCode: 500, responseTime: 3410, timestamp: mins(6) },
    { id: 'l005c', statusCode: 500, responseTime: 2980, timestamp: mins(11) },
    { id: 'l005d', statusCode: 500, responseTime: 3100, timestamp: mins(16) },
    { id: 'l005e', statusCode: 200, responseTime: 512, timestamp: mins(21) },
    { id: 'l005f', statusCode: 200, responseTime: 498, timestamp: mins(26) },
    { id: 'l005g', statusCode: 200, responseTime: 520, timestamp: mins(31) },
    { id: 'l005h', statusCode: 200, responseTime: 505, timestamp: mins(36) },
    { id: 'l005i', statusCode: 500, responseTime: 2750, timestamp: mins(41) },
    { id: 'l005j', statusCode: 200, responseTime: 491, timestamp: mins(46) },
  ],
  api_006: [
    { id: 'l006a', statusCode: 200, responseTime: 34, timestamp: mins(2) },
    { id: 'l006b', statusCode: 200, responseTime: 29, timestamp: mins(7) },
    { id: 'l006c', statusCode: 200, responseTime: 38, timestamp: mins(12) },
    { id: 'l006d', statusCode: 200, responseTime: 31, timestamp: mins(17) },
    { id: 'l006e', statusCode: 200, responseTime: 36, timestamp: mins(22) },
    { id: 'l006f', statusCode: 200, responseTime: 28, timestamp: mins(27) },
    { id: 'l006g', statusCode: 200, responseTime: 40, timestamp: mins(32) },
    { id: 'l006h', statusCode: 200, responseTime: 33, timestamp: mins(37) },
    { id: 'l006i', statusCode: 200, responseTime: 27, timestamp: mins(42) },
    { id: 'l006j', statusCode: 200, responseTime: 35, timestamp: mins(47) },
  ],
};

export function deriveApiStatus(logs) {
  if (!logs || logs.length === 0) return { status: 'UNKNOWN', avgResponseTime: 0, lastChecked: null };
  const sorted = [...logs].sort((a, b) => b.timestamp - a.timestamp);
  const latest = sorted[0];
  const status = latest.statusCode >= 200 && latest.statusCode < 400 ? 'UP' : 'DOWN';
  const avgResponseTime = Math.round(logs.reduce((sum, l) => sum + l.responseTime, 0) / logs.length);
  return { status, avgResponseTime, lastChecked: latest.timestamp };
}

export function formatTimestamp(ts) {
  if (!ts) return '—';

  const timestamp = new Date(ts).getTime();

  const diff = Math.floor((Date.now() - timestamp) / 1000);

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;

  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function generateId() {
  return `api_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateInitialLogs(apiId) {
  const now = Date.now();
  return Array.from({ length: 5 }, (_, i) => ({
    id: `${apiId}_log${i}`,
    statusCode: 200,
    responseTime: Math.floor(Math.random() * 200) + 50,
    timestamp: now - (i + 1) * 5 * 60 * 1000,
  }));
}
