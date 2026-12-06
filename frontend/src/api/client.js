// The one place the frontend talks to the backend.
// Set VITE_API_URL at build time to point at a deployed backend.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Adding and deleting APIs need the owner's admin key, remembered in this browser.
const ADMIN_KEY_STORAGE = 'apiObservatory.adminKey';

export function getAdminKey() {
  return localStorage.getItem(ADMIN_KEY_STORAGE);
}

export function saveAdminKey(key) {
  localStorage.setItem(ADMIN_KEY_STORAGE, key);
}

function clearAdminKey() {
  localStorage.removeItem(ADMIN_KEY_STORAGE);
}

// Thrown for any failed request. `status` is the HTTP status, or null if the server was unreachable.
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// The free host puts the backend to sleep when idle; the first request then fails or hangs
// while it boots. Requests wait for it (polling /health with backoff) for up to WAKE_TIMEOUT_MS.
const SLOW_AFTER_MS = 5_000;
const WAKE_TIMEOUT_MS = 90_000;
const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 15_000];
// Once /health answers, the resent request still gets at least this long.
const RESEND_TIMEOUT_MS = 15_000;

// Listeners are told `true` while any request is waiting for the backend, `false` once none is.
const wakeListeners = new Set();
let requestsWaiting = 0;

export function onServerWaking(listener) {
  wakeListeners.add(listener);
  return () => wakeListeners.delete(listener);
}

function setWaiting(change) {
  const wasWaiting = requestsWaiting > 0;
  requestsWaiting += change;
  const isWaiting = requestsWaiting > 0;
  if (isWaiting !== wasWaiting) wakeListeners.forEach((listener) => listener(isWaiting));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Resolves with the response, or null if the server could not be reached before `deadline`.
// A request still hanging at the deadline is abandoned, not cancelled.
async function fetchBefore(url, options, deadline) {
  let timer;
  const timedOut = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), Math.max(0, deadline - Date.now()));
  });
  try {
    return await Promise.race([fetch(url, options).catch(() => null), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

// Polls /health with backoff until it answers (true) or the deadline passes (false).
async function waitForServer(deadline) {
  for (let attempt = 0; Date.now() < deadline; attempt += 1) {
    await sleep(Math.min(BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)], deadline - Date.now()));
    const health = await fetchBefore(`${API_URL}/health`, {}, deadline);
    if (health?.ok) return true;
  }
  return false;
}

// Sends the request, waiting for a sleeping backend to wake up if needed.
async function fetchWakingServer(url, options) {
  const deadline = Date.now() + WAKE_TIMEOUT_MS;
  let waiting = false;
  const startWaiting = () => {
    if (!waiting) setWaiting(+1);
    waiting = true;
  };
  const slowTimer = setTimeout(startWaiting, SLOW_AFTER_MS);
  try {
    const response = await fetchBefore(url, options, deadline);
    if (response) return response;
    startWaiting();
    if (await waitForServer(deadline)) {
      return await fetchBefore(url, options, Math.max(deadline, Date.now() + RESEND_TIMEOUT_MS));
    }
    return null;
  } finally {
    clearTimeout(slowTimer);
    if (waiting) setWaiting(-1);
  }
}

async function request(path, options = {}) {
  const response = await fetchWakingServer(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response) {
    throw new ApiError('Could not reach the server. Check your connection and try again.', null);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(body?.error || `Request failed (HTTP ${response.status}).`, response.status);
  }
  return body.data;
}

async function adminRequest(path, options) {
  try {
    return await request(path, {
      ...options,
      headers: { 'X-Admin-Key': getAdminKey() ?? '', ...options.headers },
    });
  } catch (err) {
    if (err.status === 401) clearAdminKey();
    throw err;
  }
}

export function listServices() {
  return request('/api/services');
}

export function getServiceLogs(serviceId) {
  return request(`/api/services/${serviceId}/logs`);
}

export function createService(name, url) {
  return adminRequest('/api/services', {
    method: 'POST',
    body: JSON.stringify({ name, url }),
  });
}

export function deleteService(serviceId) {
  return adminRequest(`/api/services/${serviceId}`, { method: 'DELETE' });
}
