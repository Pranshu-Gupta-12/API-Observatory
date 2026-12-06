const request = require('supertest');

// The redirect probe is the app's only outgoing HTTP call on create. Fake it at the
// HTTP boundary so tests never touch the network; the monitor's pingUrl stays real.
jest.mock('../src/utils/httpClient', () => ({
  ...jest.requireActual('../src/utils/httpClient'),
  requestWithoutRedirects: jest.fn()
}));
const { requestWithoutRedirects } = require('../src/utils/httpClient');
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
beforeEach(() => {
  requestWithoutRedirects.mockReset();
  requestWithoutRedirects.mockResolvedValue({ statusCode: 200, location: null });
});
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
    await addService('Cloudflare', 'https://1.1.1.1');
    await addService('Google DNS', 'https://8.8.8.8/get');

    const response = await request(app).get('/api/services');

    expect(response.status).toBe(200);
    expect(response.body.data.map((s) => s.name).sort()).toEqual(['Cloudflare', 'Google DNS']);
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
    const service = await addService('New', 'https://9.9.9.9');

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
    const service = await addService('Cloudflare', 'https://1.1.1.1');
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
    const service = await addService('Cloudflare', 'https://1.1.1.1');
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
    const response = await request(app).post('/api/services').send({ name: 'Cloudflare', url: 'https://1.1.1.1' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
  });

  test.each([
    ['missing', { url: 'https://1.1.1.1' }],
    ['blank', { name: '   ', url: 'https://1.1.1.1' }]
  ])('rejects a create with a %s name', async (_label, body) => {
    const response = await request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, error: expect.stringMatching(/name/i) });
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
  });

  test('rejects a second API with the same URL', async () => {
    await addService('Cloudflare', 'https://1.1.1.1');

    const response = await request(app)
      .post('/api/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ name: 'Cloudflare again', url: 'https://1.1.1.1' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ success: false, error: expect.stringMatching(/already/i) });
    const list = await request(app).get('/api/services');
    expect(list.body.data.map((s) => s.name)).toEqual(['Cloudflare']);
  });

  test('two concurrent creates of the same URL give one 201 and one 409', async () => {
    const create = (name) =>
      request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send({ name, url: 'https://1.1.1.1' });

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

describe('POST /api/services redirect warning', () => {
  const create = (name, url) => request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send({ name, url });

  test('a URL answering 301 is still added and reports where it redirects', async () => {
    requestWithoutRedirects.mockResolvedValue({ statusCode: 301, location: 'https://1.0.0.1/v2' });

    const response = await create('Moved', 'https://1.1.1.1/v1');

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual(
      expect.objectContaining({ name: 'Moved', url: 'https://1.1.1.1/v1', redirectsTo: 'https://1.0.0.1/v2' })
    );
    const list = await request(app).get('/api/services');
    expect(list.body.data.map((s) => s.url)).toEqual(['https://1.1.1.1/v1']);
  });

  test('a 302 with a relative Location reports the full URL to register instead', async () => {
    requestWithoutRedirects.mockResolvedValue({ statusCode: 302, location: '/v2/status?x=1' });

    const response = await create('Moved', 'https://1.1.1.1/v1/status');

    expect(response.status).toBe(201);
    expect(response.body.data.redirectsTo).toBe('https://1.1.1.1/v2/status?x=1');
  });

  test.each([
    ['a link-local address', 'http://169.254.169.254/latest/meta-data'],
    ['this machine', 'http://127.0.0.1:8080/admin'],
    ['a non-HTTP scheme', 'file:///etc/passwd']
  ])('a redirect to %s is not suggested', async (_label, location) => {
    requestWithoutRedirects.mockResolvedValue({ statusCode: 302, location });

    const response = await create('Sneaky', 'https://1.1.1.1');

    expect(response.status).toBe(201);
    expect(response.body.data).not.toHaveProperty('redirectsTo');
  });

  test.each([
    ['200 OK', { statusCode: 200, location: null }],
    ['a non-redirect status that sends a Location header', { statusCode: 201, location: 'https://1.0.0.1/new' }]
  ])('a URL answering %s has no redirect flag', async (_label, answer) => {
    requestWithoutRedirects.mockResolvedValue(answer);

    const response = await create('Plain', 'https://1.1.1.1');

    expect(response.status).toBe(201);
    expect(response.body.data).not.toHaveProperty('redirectsTo');
  });

  test('a network failure during the redirect check does not block the add', async () => {
    requestWithoutRedirects.mockRejectedValue(new Error('connect ECONNREFUSED 1.1.1.1:443'));

    const response = await create('Unreachable', 'https://1.1.1.1');

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual(expect.objectContaining({ name: 'Unreachable' }));
    expect(response.body.data).not.toHaveProperty('redirectsTo');
    const list = await request(app).get('/api/services');
    expect(list.body.data.map((s) => s.name)).toEqual(['Unreachable']);
  });
});

describe('POST /api/services limit of 40 APIs', () => {
  async function addManyServices(count) {
    for (let n = 1; n <= count; n += 1) {
      await addService(`API ${n}`, `https://1.1.1.1/a${n}`);
    }
  }

  test('accepts a 40th API', async () => {
    await addManyServices(39);

    const response = await request(app)
      .post('/api/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ name: 'Fortieth', url: 'https://1.1.1.1/a40' });

    expect(response.status).toBe(201);
    const list = await request(app).get('/api/services');
    expect(list.body.data).toHaveLength(40);
  });

  test('rejects a 41st API with a message about the limit', async () => {
    await addManyServices(40);

    const response = await request(app)
      .post('/api/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ name: 'One too many', url: 'https://1.1.1.1/a41' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ success: false, error: expect.stringMatching(/\b40\b/) });
    const list = await request(app).get('/api/services');
    expect(list.body.data).toHaveLength(40);
  });
});

describe('POST /api/services URL safety', () => {
  async function expectRejected(url, message) {
    const response = await request(app).post('/api/services').set('X-Admin-Key', ADMIN_KEY).send({ name: 'Unsafe', url });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ success: false, error: message });
    const list = await request(app).get('/api/services');
    expect(list.body.data).toEqual([]);
  }

  test.each(['ftp://example.com/file', 'file:///etc/passwd'])('rejects the non-web URL %s', async (url) => {
    await expectRejected(url, 'URL must start with http:// or https://');
  });

  test('rejects a loopback address', async () => {
    await expectRejected('http://127.0.0.1:3000/health', 'URL must not point to this machine (loopback address 127.0.0.1)');
  });

  test.each(['10.0.0.5', '192.168.1.1'])('rejects the private network address %s', async (address) => {
    await expectRejected(`http://${address}/`, `URL must not point to a private network (private address ${address})`);
  });

  test('rejects the IPv6 loopback address', async () => {
    await expectRejected('http://[::1]:3000/', 'URL must not point to this machine (loopback address ::1)');
  });

  test.each(['fc00::1', 'fd12:3456::1'])('rejects the IPv6 unique-local address %s', async (address) => {
    await expectRejected(`http://[${address}]/`, `URL must not point to a private network (unique-local address ${address})`);
  });

  test.each([
    ['http://169.254.169.254/latest/meta-data', '169.254.169.254'],
    ['http://[fe80::1]/', 'fe80::1']
  ])('rejects the link-local URL %s', async (url, address) => {
    await expectRejected(url, `URL must not point to a link-local address (${address})`);
  });

  test.each(['224.0.0.1', 'ff02::1'])('rejects the multicast address %s', async (address) => {
    const host = address.includes(':') ? `[${address}]` : address;
    await expectRejected(`http://${host}/`, `URL must not point to a multicast address (${address})`);
  });

  test.each(['0.0.0.0', '::'])('rejects the unspecified address %s', async (address) => {
    const host = address.includes(':') ? `[${address}]` : address;
    await expectRejected(`http://${host}/`, `URL must not point to an unspecified address (${address})`);
  });

  test.each(['240.0.0.1', '100.64.0.1', '255.255.255.255', '2001:db8::1'])(
    'rejects the reserved address %s',
    async (address) => {
      const host = address.includes(':') ? `[${address}]` : address;
      await expectRejected(`http://${host}/`, `URL must not point to a reserved address (${address})`);
    }
  );

  test('rejects localhost because it resolves to a loopback address', async () => {
    // Real DNS lookup: localhost may answer with 127.0.0.1 or ::1 first, depending on the machine.
    await expectRejected(
      'http://localhost:3000/health',
      expect.stringMatching(/^URL must not point to this machine \(localhost resolves to loopback address (127\.0\.0\.1|::1)\)$/)
    );
  });

  test('rejects a host name that does not exist', async () => {
    // ".invalid" names never resolve (RFC 2606), so this fails the same way online or offline.
    await expectRejected('https://no-such-api.invalid/', 'URL host no-such-api.invalid could not be found');
  });

  test.each(['https://1.1.1.1/', 'https://[2606:4700:4700::1111]/'])('accepts the public URL %s', async (url) => {
    const service = await addService('Public', url);

    expect(service.url).toBe(url);
  });

  test('rejects an IPv4-mapped IPv6 loopback address', async () => {
    await expectRejected('http://[::ffff:127.0.0.1]/', 'URL must not point to this machine (loopback address 127.0.0.1)');
  });
});

describe('DELETE /api/services/:id', () => {
  test('deletes an API and its history with the admin key', async () => {
    const service = await addService('Cloudflare', 'https://1.1.1.1');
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
    const service = await addService('Cloudflare', 'https://1.1.1.1');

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
