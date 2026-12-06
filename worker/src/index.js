import { neon, neonConfig } from '@neondatabase/serverless';
import { createMonitorDatabase } from './database.js';
import { createScheduledHandler } from './scheduledHandler.js';

const DEFAULT_PING_TIMEOUT_MS = 5000;
const DEFAULT_RETENTION_DAYS = 30;

function neonDatabase(env) {
  // Local development only: send SQL to scripts/local-sql-proxy.js instead of Neon.
  if (env.NEON_FETCH_ENDPOINT) {
    neonConfig.fetchEndpoint = env.NEON_FETCH_ENDPOINT;
  }
  const sql = neon(env.DATABASE_URL);
  return createMonitorDatabase((text, params) => sql.query(text, params));
}

const runScheduledJob = createScheduledHandler((env) => ({
  db: neonDatabase(env),
  fetch: (url, init) => fetch(url, init),
  now: () => Date.now(),
  timeoutMs: Number(env.PING_TIMEOUT_MS) || DEFAULT_PING_TIMEOUT_MS,
  retentionDays: Number(env.RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
}));

export default {
  // Cron Triggers: see wrangler.jsonc. A thrown error marks the invocation failed.
  async scheduled(controller, env) {
    const summary = await runScheduledJob(controller, env);
    console.log(JSON.stringify({ cron: controller.cron, ...summary }));
  }
};
