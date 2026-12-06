import { neon, neonConfig } from '@neondatabase/serverless';
import { createMonitorDatabase } from './database.js';
import { runMonitoringCycle } from './monitoringCycle.js';

const DEFAULT_PING_TIMEOUT_MS = 5000;

function neonDatabase(env) {
  // Local development only: send SQL to scripts/local-sql-proxy.js instead of Neon.
  if (env.NEON_FETCH_ENDPOINT) {
    neonConfig.fetchEndpoint = env.NEON_FETCH_ENDPOINT;
  }
  const sql = neon(env.DATABASE_URL);
  return createMonitorDatabase((text, params) => sql.query(text, params));
}

export default {
  // Cron Trigger (every 15 minutes, see wrangler.jsonc). A thrown error marks the invocation failed.
  async scheduled(controller, env) {
    const summary = await runMonitoringCycle({
      db: neonDatabase(env),
      fetch: (url, init) => fetch(url, init),
      scheduledTime: controller.scheduledTime,
      now: () => Date.now(),
      timeoutMs: Number(env.PING_TIMEOUT_MS) || DEFAULT_PING_TIMEOUT_MS
    });
    console.log(JSON.stringify({ event: 'monitoring-run', cron: controller.cron, ...summary }));
  }
};
