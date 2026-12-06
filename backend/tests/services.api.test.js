const request = require('supertest');
const app = require('../src/app');
const { pool, resetDatabase, insertLog, closeDatabase } = require('./support/database');

const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours) => new Date(Date.now() - hours * HOUR);
const ADMIN_KEY = 'test-admin-key';

async function addService(name, url) {
  const response = await request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send({ name, url });
  expect(response.status).toBe(201);
  return response.body.data;
}

async function waitForBlockedQueries(count) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const { rows } = await pool.query(
      `SELECT count(*)::int AS count FROM pg_locks
       WHERE NOT granted AND relation = 'services'::regclass`
    );
    if (rows[0].count >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Expected ${count} queries waiting on the services table`);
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

describe('POST /api/services', () => {
  test('rejects a create without the admin key', async () => {
    const response = await request(app).post('/api/services').send({ name: 'GitHub', url: 'https://api.github.com' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
  });

  test.each([
    ['missing', { url: 'https://api.github.com' }],
    ['blank', { name: '   ', url: 'https://api.github.com' }]
  ])('rejects a create with a %s name', async (_label, body) => {
    const response = await request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, error: expect.stringMatching(/name/i) });
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
  });

  test('rejects a second API with the same URL', async () => {
    await addService('GitHub', 'https://api.github.com');

    const response = await request(app)
      .post('/api/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ name: 'GitHub again', url: 'https://api.github.com' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ success: false, error: expect.stringMatching(/already/i) });
    const list = await request(app).get('/api/services');
    expect(list.body.data.map((s) => s.name)).toEqual(['GitHub']);
  });

  test('two concurrent creates of the same URL give one 201 and one 409', async () => {
    const create = (name) =>
      request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send({ name, url: 'https://api.github.com' });

    // Lock the table so both requests' duplicate checks queue up, then release it so
    // both pass the check together and race to insert: the database must reject one.
    const lock = await pool.connect();
    let responses;
    try {
      await lock.query('BEGIN');
      await lock.query('LOCK TABLE services IN ACCESS EXCLUSIVE MODE');
      const pending = Promise.all([create('First'), create('Second')]);
      await waitForBlockedQueries(2);
      await lock.query('COMMIT');
      responses = await pending;
    } finally {
      lock.release();
    }

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    const conflict = responses.find((r) => r.status === 409);
    expect(conflict.body).toEqual({ success: false, error: expect.stringMatching(/already/i) });
    const list = await request(app).get('/api/services');
    expect(list.body.data).toHaveLength(1);
  });
});

describe('DELETE /api/services/:id', () => {
  test('deletes an API and its history with the admin key', async () => {
    const service = await addService('GitHub', 'https://api.github.com');
    await insertLog(service.id, { status: 'UP', statusCode: 200, responseTimeMs: 100, createdAt: hoursAgo(1) });

    const response = await request(app).delete(`/api/services/${service.id}`).set('X-Admin-Key', ADMIN_KEY);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
    const logs = await request(app).get(`/api/services/${service.id}/logs`);
    expect(logs.status).toBe(404);
    const { rows } = await pool.query('SELECT count(*)::int AS count FROM service_logs');
    expect(rows[0].count).toBe(0);
  });

  test.each([
    ['missing', {}],
    ['wrong', { 'X-Admin-Key': 'not-the-key' }]
  ])('refuses a delete with a %s admin key and keeps the API', async (_label, headers) => {
    const service = await addService('GitHub', 'https://api.github.com');

    const response = await request(app).delete(`/api/services/${service.id}`).set(headers);

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    const list = await request(app).get('/api/services');
    expect(list.body.data.map((s) => s.id)).toEqual([service.id]);
  });

  test('returns 404 when deleting an API that does not exist', async () => {
    const response = await request(app).delete('/api/services/999').set('X-Admin-Key', ADMIN_KEY);

    expect(response.status).toBe(404);
  });
});
