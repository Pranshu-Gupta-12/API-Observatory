const request = require('supertest');
const app = require('../src/app');
const { resetDatabase, insertLog, closeDatabase } = require('./support/database');

const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours) => new Date(Date.now() - hours * HOUR);

async function addService(name, url) {
  const response = await request(app).post('/api/services').send({ name, url });
  expect(response.status).toBe(201);
  return response.body.data;
}

beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('GET /health', () => {
  test('reports the server is healthy without touching /api', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, status: 'healthy' });
  });
});

describe('GET /api/services', () => {
  test('returns an empty list when nothing is monitored', async () => {
    const response = await request(app).get('/api/services');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: [] });
  });

  test('lists monitored APIs', async () => {
    await addService('GitHub', 'https://api.github.com');
    await addService('HTTPBin', 'https://httpbin.org/get');

    const response = await request(app).get('/api/services');

    expect(response.status).toBe(200);
    expect(response.body.data.map((s) => s.name).sort()).toEqual(['GitHub', 'HTTPBin']);
    expect(response.body.data[0]).toEqual(
      expect.objectContaining({ id: expect.any(Number), url: expect.any(String), created_at: expect.any(String) })
    );
  });
});

describe('GET /api/services/:id/logs', () => {
  test('returns 404 for an API that does not exist', async () => {
    const response = await request(app).get('/api/services/999/logs');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });

  test('returns 400 for a non-numeric id', async () => {
    const response = await request(app).get('/api/services/abc/logs');

    expect(response.status).toBe(400);
  });

  test('an API with no checks has empty logs and null analytics', async () => {
    const service = await addService('New', 'https://example.com');

    const response = await request(app).get(`/api/services/${service.id}/logs`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      logs: [],
      pagination: { page: 1, limit: 50, totalCount: 0, totalPages: 0 },
      analytics: {
        latestStatus: null,
        latestStatusCode: null,
        avgResponseTimeMs: null,
        lastSuccessfulCheck: null,
        lastFailedCheck: null,
        uptimePercentage24h: null
      }
    });
  });

  test('returns newest logs first with analytics over its history', async () => {
    const service = await addService('GitHub', 'https://api.github.com');
    const oldDown = hoursAgo(30);
    const failed = hoursAgo(3);
    const succeeded = hoursAgo(2);
    const latest = hoursAgo(1);
    await insertLog(service.id, { status: 'DOWN', errorMessage: 'Request timed out', createdAt: oldDown });
    await insertLog(service.id, { status: 'DOWN', statusCode: 500, responseTimeMs: 300, errorMessage: 'Received status code 500', createdAt: failed });
    await insertLog(service.id, { status: 'UP', statusCode: 200, responseTimeMs: 100, createdAt: succeeded });
    await insertLog(service.id, { status: 'UP', statusCode: 204, responseTimeMs: 201, createdAt: latest });

    const response = await request(app).get(`/api/services/${service.id}/logs`);

    expect(response.status).toBe(200);
    const { logs, pagination, analytics } = response.body.data;
    expect(logs.map((log) => log.status_code)).toEqual([204, 200, 500, null]);
    expect(pagination).toEqual({ page: 1, limit: 50, totalCount: 4, totalPages: 1 });
    expect(analytics).toEqual({
      latestStatus: 'UP',
      latestStatusCode: 204,
      avgResponseTimeMs: 200.33, // (300 + 100 + 201) / 3; the timeout has no latency
      lastSuccessfulCheck: latest.toISOString(),
      lastFailedCheck: failed.toISOString(),
      uptimePercentage24h: 66.67 // 2 UP of the 3 checks in the last 24 hours
    });
  });

  test('pages through older logs', async () => {
    const service = await addService('GitHub', 'https://api.github.com');
    for (let hour = 5; hour >= 1; hour -= 1) {
      await insertLog(service.id, { status: 'UP', statusCode: 200, responseTimeMs: hour, createdAt: hoursAgo(hour) });
    }

    const response = await request(app).get(`/api/services/${service.id}/logs?page=2&limit=2`);

    expect(response.status).toBe(200);
    expect(response.body.data.logs.map((log) => log.response_time_ms)).toEqual([3, 4]);
    expect(response.body.data.pagination).toEqual({ page: 2, limit: 2, totalCount: 5, totalPages: 3 });
  });
});
