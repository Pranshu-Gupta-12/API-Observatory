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

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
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
