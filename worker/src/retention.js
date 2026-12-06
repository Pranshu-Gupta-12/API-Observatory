const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Daily cleanup: deletes logs whose check time is more than `retentionDays` before `now()`,
 * in one statement. Returns `{ deleted }`. A database failure rejects, so Cloudflare may retry.
 */
export async function runRetention({ db, now, retentionDays = 30 }) {
  const deleted = await db.deleteLogsOlderThan(now() - retentionDays * DAY_MS);
  return { deleted };
}
