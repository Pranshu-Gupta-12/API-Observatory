import { runRetention } from '../src/retention.js';
import { pool, testMonitorDatabase, resetDatabase, addApi, addLog, logTimes } from './support/database.js';

const NOW = Date.parse('2026-12-06T03:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

beforeEach(resetDatabase);
afterAll(() => pool.end());

test('logs older than 30 days are deleted, newer ones are kept', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  await addLog(id, NOW - 45 * DAY);
  await addLog(id, NOW - 30 * DAY - 1000);
  await addLog(id, NOW - 30 * DAY + 1000);
  await addLog(id, NOW - 1 * DAY);

  const summary = await runRetention({ db: testMonitorDatabase(), now: () => NOW });

  expect(summary).toEqual({ deleted: 2 });
  expect(await logTimes(id)).toEqual(['2026-11-06T03:00:01.000Z', '2026-12-05T03:00:00.000Z']);
});

test('the retention period is configurable', async () => {
  const id = await addApi('One', 'https://1.1.1.1/');
  await addLog(id, NOW - 8 * DAY);
  await addLog(id, NOW - 6 * DAY);

  const summary = await runRetention({ db: testMonitorDatabase(), now: () => NOW, retentionDays: 7 });

  expect(summary).toEqual({ deleted: 1 });
  expect(await logTimes(id)).toEqual(['2026-11-30T03:00:00.000Z']);
});
