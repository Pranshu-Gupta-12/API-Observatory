import fs from 'node:fs';
import { createScheduledHandler, CRONS } from '../src/scheduledHandler.js';
import { pool, testMonitorDatabase, resetDatabase, addApi, addLog, logTimes, countLogs } from './support/database.js';

const NOW = Date.parse('2026-12-06T03:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function handlerWithFakes() {
  const fetchCalls = [];
  const scheduled = createScheduledHandler(() => ({
    db: testMonitorDatabase(),
    fetch: async (url) => {
      fetchCalls.push(url);
      return new Response(null, { status: 200 });
    },
    now: () => NOW,
    timeoutMs: 5000,
    retentionDays: 30
  }));
  return { scheduled, fetchCalls };
}

beforeEach(resetDatabase);
afterAll(() => pool.end());

test('the 15-minute trigger runs a monitoring cycle', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  await addLog(id, NOW - 45 * DAY);
  const { scheduled, fetchCalls } = handlerWithFakes();

  const summary = await scheduled({ cron: CRONS.monitoring, scheduledTime: NOW }, {});

  expect(summary).toMatchObject({ claimed: true, checked: 1 });
  expect(fetchCalls).toEqual(['https://1.1.1.1/']);
  expect(await countLogs()).toBe(2);
});

test('the daily trigger runs the cleanup and checks nothing', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  await addLog(id, NOW - 45 * DAY);
  await addLog(id, NOW - 1 * DAY);
  const { scheduled, fetchCalls } = handlerWithFakes();

  const summary = await scheduled({ cron: CRONS.retention, scheduledTime: NOW }, {});

  expect(summary).toEqual({ deleted: 1 });
  expect(fetchCalls).toEqual([]);
  expect(await logTimes(id)).toEqual(['2026-12-05T03:00:00.000Z']);
});

test('an unknown trigger fails instead of silently doing nothing', async () => {
  const { scheduled, fetchCalls } = handlerWithFakes();

  await expect(scheduled({ cron: '0 * * * *', scheduledTime: NOW }, {})).rejects.toThrow('0 * * * *');
  expect(fetchCalls).toEqual([]);
});

test('every Cron Trigger in wrangler.jsonc has a route, and every route is scheduled', () => {
  const config = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const withoutComments = config.replace(/^\s*\/\/.*$/gm, '');
  const { triggers } = JSON.parse(withoutComments);

  expect([...triggers.crons].sort()).toEqual(Object.values(CRONS).sort());
});
