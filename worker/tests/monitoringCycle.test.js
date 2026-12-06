import { runMonitoringCycle } from '../src/monitoringCycle.js';
import { pool, runQueryWithPg, testMonitorDatabase, resetDatabase, addApi, logsFor, countLogs } from './support/database.js';

const SCHEDULED_TIME = Date.parse('2026-12-06T10:15:00Z');

// Answers every URL with the status from `statuses` (default 200). Never touches the network.
function fakeFetch(statuses = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: statuses[url] ?? 200 });
  };
  return { fetch, calls };
}

// A fetch whose answers the test releases one by one, to control concurrency and timing.
function controllableFetch() {
  const pending = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const fetch = (url) =>
    new Promise((resolve) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      pending.push({
        url,
        answer: (status = 200) => {
          inFlight -= 1;
          resolve(new Response(null, { status }));
        }
      });
    });
  return { fetch, pending, maxInFlight: () => maxInFlight };
}

// Lets the cycle's promises (and its database queries) make progress.
async function settle() {
  for (let i = 0; i < 20; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function runCycle(overrides = {}) {
  return runMonitoringCycle({
    db: testMonitorDatabase(),
    fetch: fakeFetch().fetch,
    scheduledTime: SCHEDULED_TIME,
    now: Date.now,
    ...overrides
  });
}

beforeEach(resetDatabase);
afterAll(() => pool.end());

test('an API answering 200 is saved as UP for this run', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');

  const summary = await runCycle();

  expect(summary).toEqual({ claimed: true, checked: 1, up: 1, down: 0 });
  const [log] = await logsFor(id);
  expect(log).toMatchObject({ status_code: 200, uptime_status: 'UP', error_message: null });
  expect(log.run_time.getTime()).toBe(SCHEDULED_TIME);
});

test.each([404, 500, 503])('an API answering %i is saved as DOWN with the status in the message', async (status) => {
  const id = await addApi('Broken', 'https://1.1.1.1/broken');

  const summary = await runCycle({ fetch: fakeFetch({ 'https://1.1.1.1/broken': status }).fetch });

  expect(summary).toEqual({ claimed: true, checked: 1, up: 0, down: 1 });
  expect(await logsFor(id)).toEqual([
    expect.objectContaining({ status_code: status, uptime_status: 'DOWN', error_message: `Received status code ${status}` })
  ]);
});

test('redirects are not followed: fetch is asked for a manual redirect and a 301 counts as UP', async () => {
  const id = await addApi('Moved', 'https://1.1.1.1/old');
  const { fetch, calls } = fakeFetch({ 'https://1.1.1.1/old': 301 });

  await runCycle({ fetch });

  expect(calls).toHaveLength(1);
  expect(calls[0].init.redirect).toBe('manual');
  expect(await logsFor(id)).toEqual([expect.objectContaining({ status_code: 301, uptime_status: 'UP', error_message: null })]);
});

test('a check that hangs past the timeout is saved as DOWN "Request timed out"', async () => {
  const id = await addApi('Slow', 'https://1.1.1.1/slow');
  const hangUntilAborted = (url, init) =>
    new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)));

  const summary = await runCycle({ fetch: hangUntilAborted, timeoutMs: 20 });

  expect(summary).toMatchObject({ checked: 1, down: 1 });
  expect(await logsFor(id)).toEqual([
    expect.objectContaining({ status_code: null, uptime_status: 'DOWN', error_message: 'Request timed out' })
  ]);
});

test('a network error is saved as DOWN with the error message', async () => {
  const id = await addApi('Gone', 'https://1.1.1.1/gone');
  const failingFetch = async () => {
    throw new TypeError('Network connection lost.');
  };

  await runCycle({ fetch: failingFetch });

  expect(await logsFor(id)).toEqual([
    expect.objectContaining({ status_code: null, uptime_status: 'DOWN', error_message: 'Network connection lost.' })
  ]);
});

test('one failing check does not affect the others', async () => {
  const healthy = await addApi('Healthy', 'https://1.1.1.1/a');
  const broken = await addApi('Broken', 'https://1.1.1.2/b');
  const alsoHealthy = await addApi('Also healthy', 'https://1.1.1.3/c');
  const fetch = async (url) => {
    if (url === 'https://1.1.1.2/b') throw new Error('Connection refused');
    return new Response(null, { status: 204 });
  };

  const summary = await runCycle({ fetch });

  expect(summary).toEqual({ claimed: true, checked: 3, up: 2, down: 1 });
  expect(await logsFor(healthy)).toEqual([expect.objectContaining({ uptime_status: 'UP', status_code: 204 })]);
  expect(await logsFor(broken)).toEqual([expect.objectContaining({ uptime_status: 'DOWN', error_message: 'Connection refused' })]);
  expect(await logsFor(alsoHealthy)).toEqual([expect.objectContaining({ uptime_status: 'UP', status_code: 204 })]);
});

test('never more than 6 checks are in flight at once, and every API still gets checked', async () => {
  const ids = [];
  for (let i = 1; i <= 10; i += 1) {
    ids.push(await addApi(`API ${i}`, `https://1.1.1.${i}/`));
  }
  const fake = controllableFetch();

  const run = runCycle({ fetch: fake.fetch });
  await settle();
  expect(fake.pending).toHaveLength(6);
  while (fake.pending.some((call) => !call.answered)) {
    const next = fake.pending.find((call) => !call.answered);
    next.answered = true;
    next.answer();
    await settle();
  }
  const summary = await run;

  expect(fake.maxInFlight()).toBe(6);
  expect(fake.pending).toHaveLength(10);
  expect(summary).toEqual({ claimed: true, checked: 10, up: 10, down: 0 });
});

test('latency is measured from when each check starts, not from when it was queued', async () => {
  const ids = [];
  for (let i = 1; i <= 7; i += 1) {
    ids.push(await addApi(`API ${i}`, `https://1.1.1.${i}/`));
  }
  const fake = controllableFetch();
  let clock = Date.parse('2026-12-06T10:15:01Z');
  const now = () => clock;

  const run = runCycle({ fetch: fake.fetch, now });
  await settle();
  clock += 100;
  fake.pending[0].answer(); // API 1 took 100 ms; API 7 starts now, after waiting 100 ms in the queue
  await settle();
  clock += 30;
  fake.pending.slice(1).forEach((call) => call.answer());
  await run;

  expect((await logsFor(ids[0]))[0].response_time_ms).toBe(100);
  expect((await logsFor(ids[1]))[0].response_time_ms).toBe(130);
  expect((await logsFor(ids[6]))[0].response_time_ms).toBe(30);
});

// Records every query the adapter sends to the database; optionally fails the nth one.
function countingDatabase({ failQueryNumber } = {}) {
  const queries = [];
  const db = testMonitorDatabase(async (text, params) => {
    queries.push(text);
    if (queries.length === failQueryNumber) {
      throw new Error('Connection to the database was lost');
    }
    return runQueryWithPg(text, params);
  });
  return { db, queries };
}

const MINUTE = 60 * 1000;

test('a run uses one database request to claim and list, and one to save all results', async () => {
  for (let i = 1; i <= 8; i += 1) {
    await addApi(`API ${i}`, `https://1.1.1.${i}/`);
  }
  const { db, queries } = countingDatabase();

  await runCycle({ db });

  expect(queries).toHaveLength(2);
  expect(await countLogs()).toBe(8);
});

test('a second run with the same scheduled time checks nothing and writes nothing', async () => {
  await addApi('One', 'https://1.1.1.1/');
  await runCycle();
  const { fetch, calls } = fakeFetch();

  const summary = await runCycle({ fetch });

  expect(summary).toEqual({ claimed: false, checked: 0, up: 0, down: 0 });
  expect(calls).toHaveLength(0);
  expect(await countLogs()).toBe(1);
});

test('a run whose save fails reports failure and leaves no logs', async () => {
  await addApi('One', 'https://1.1.1.1/');
  const { db } = countingDatabase({ failQueryNumber: 2 });

  await expect(runCycle({ db })).rejects.toThrow('Connection to the database was lost');
  expect(await countLogs()).toBe(0);
});

test('a claim older than 10 minutes with no logs can be taken over, a younger one cannot', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  const claimedAt = SCHEDULED_TIME + 2000;
  const crashed = countingDatabase({ failQueryNumber: 2 });
  await expect(runCycle({ db: crashed.db, now: () => claimedAt })).rejects.toThrow();

  const tooSoon = await runCycle({ now: () => claimedAt + 9 * MINUTE });
  const takeOver = await runCycle({ now: () => claimedAt + 11 * MINUTE });

  expect(tooSoon.claimed).toBe(false);
  expect(takeOver).toEqual({ claimed: true, checked: 1, up: 1, down: 0 });
  expect(await logsFor(id)).toHaveLength(1);
});

test('a stale claim whose run already saved logs is not taken over', async () => {
  await addApi('One', 'https://1.1.1.1/');
  const claimedAt = SCHEDULED_TIME + 2000;
  await runCycle({ now: () => claimedAt });
  const { fetch, calls } = fakeFetch();

  const summary = await runCycle({ fetch, now: () => claimedAt + 30 * MINUTE });

  expect(summary.claimed).toBe(false);
  expect(calls).toHaveLength(0);
  expect(await countLogs()).toBe(1);
});

test('when a slow run saves after its claim was taken over, no duplicate rows are written', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  const slow = controllableFetch();
  let clock = SCHEDULED_TIME + 2000;
  const slowRun = runCycle({ fetch: slow.fetch, now: () => clock });
  await settle();

  clock += 11 * MINUTE;
  const takeOver = await runCycle({ now: () => clock });
  slow.pending[0].answer(500);
  await slowRun;

  expect(takeOver.claimed).toBe(true);
  expect(await logsFor(id)).toEqual([expect.objectContaining({ uptime_status: 'UP' })]);
});

test('an API deleted while the run was checking it does not fail the save', async () => {
  const kept = await addApi('Kept', 'https://1.1.1.1/');
  const deleted = await addApi('Deleted', 'https://1.1.1.2/');
  const fetch = async (url) => {
    if (url === 'https://1.1.1.2/') {
      await pool.query('DELETE FROM services WHERE id = $1', [deleted]);
    }
    return new Response(null, { status: 200 });
  };

  await runCycle({ fetch });

  expect(await logsFor(kept)).toHaveLength(1);
  expect(await countLogs()).toBe(1);
});

test('a run with no monitored APIs claims its slot and saves nothing', async () => {
  const { db, queries } = countingDatabase();

  const summary = await runCycle({ db });

  expect(summary).toEqual({ claimed: true, checked: 0, up: 0, down: 0 });
  expect(queries).toHaveLength(1);
});

test('two invocations of the same run at the same moment check each API once', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  const first = fakeFetch();
  const second = fakeFetch();

  const summaries = await Promise.all([runCycle({ fetch: first.fetch }), runCycle({ fetch: second.fetch })]);

  expect(summaries.map((s) => s.claimed).sort()).toEqual([false, true]);
  expect(first.calls.length + second.calls.length).toBe(1);
  expect(await logsFor(id)).toHaveLength(1);
});
