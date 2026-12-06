function classify(statusCode) {
  const isUp = statusCode >= 200 && statusCode < 400;
  return {
    statusCode,
    uptimeStatus: isUp ? 'UP' : 'DOWN',
    errorMessage: isUp ? null : `Received status code ${statusCode}`
  };
}

function describeFailure(err) {
  const timedOut = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
  return {
    statusCode: null,
    uptimeStatus: 'DOWN',
    errorMessage: timedOut ? 'Request timed out' : (err && err.message) || String(err)
  };
}

// Always resolves: a failing check becomes a DOWN result, it never fails the run.
async function checkApi(api, { fetch, now, timeoutMs }) {
  const startedAt = now();
  let outcome;
  try {
    const response = await fetch(api.url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs)
    });
    // Discard the body unread: the status is all a check needs.
    response.body?.cancel().catch(() => {});
    outcome = classify(response.status);
  } catch (err) {
    outcome = describeFailure(err);
  }
  return { serviceId: api.id, responseTimeMs: now() - startedAt, ...outcome };
}

// Runs `task` over every item with at most `limit` running at once. Results keep the items' order.
async function mapWithLimit(items, limit, task) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function lane() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await task(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

function summarize(results) {
  const up = results.filter((r) => r.uptimeStatus === 'UP').length;
  return { claimed: true, checked: results.length, up, down: results.length - up };
}

// Cloudflare allows 6 connections waiting for response headers at once.
const MAX_CHECKS_IN_FLIGHT = 6;

/**
 * One monitoring run: claims the run's time slot, checks every monitored API (at most 6 at once,
 * redirects not followed, `timeoutMs` per check) and saves all results in one statement.
 *
 * - `db`: from createMonitorDatabase. `fetch`: the runtime's fetch. `scheduledTime`: the run's
 *   scheduled time in ms (Cloudflare's controller.scheduledTime). `now()`: the clock, in ms.
 * - Returns `{ claimed, checked, up, down }`. `claimed` is false when another invocation owns this run.
 * - A failing check becomes a DOWN result. Only a database failure rejects, so Cloudflare may retry.
 */
export async function runMonitoringCycle({ db, fetch, scheduledTime, now, timeoutMs = 5000 }) {
  const apis = await db.claimRunAndListApis(scheduledTime, now());
  if (apis === null) {
    return { claimed: false, checked: 0, up: 0, down: 0 };
  }
  const results = await mapWithLimit(apis, MAX_CHECKS_IN_FLIGHT, (api) => checkApi(api, { fetch, now, timeoutMs }));
  await db.saveResults(scheduledTime, results);
  return summarize(results);
}
