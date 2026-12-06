// The one place the frontend talks to the backend.
// Set VITE_API_URL at build time to point at a deployed backend.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error || `Request failed (HTTP ${response.status}).`);
  }
  return body.data;
}

export function listServices() {
  return request('/api/services');
}

export function getServiceLogs(serviceId) {
  return request(`/api/services/${serviceId}/logs`);
}

export function createService(name, url) {
  return request('/api/services', {
    method: 'POST',
    body: JSON.stringify({ name, url }),
  });
}
