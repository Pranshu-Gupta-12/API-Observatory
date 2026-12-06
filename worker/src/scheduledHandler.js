import { runMonitoringCycle } from './monitoringCycle.js';
import { runRetention } from './retention.js';

// Must match `triggers.crons` in wrangler.jsonc (a test checks this).
export const CRONS = {
  monitoring: '*/15 * * * *',
  retention: '0 3 * * *'
};

/**
 * Builds the Worker's `scheduled` handler. `makeDependencies(env)` returns
 * `{ db, fetch, now, timeoutMs, retentionDays }`. Each Cron Trigger is routed by its cron string;
 * an unknown one throws. Resolves to the run's summary.
 */
export function createScheduledHandler(makeDependencies) {
  return async function scheduled(controller, env) {
    const { db, fetch, now, timeoutMs, retentionDays } = makeDependencies(env);
    switch (controller.cron) {
      case CRONS.monitoring:
        return runMonitoringCycle({ db, fetch, scheduledTime: controller.scheduledTime, now, timeoutMs });
      case CRONS.retention:
        return runRetention({ db, now, retentionDays });
      default:
        throw new Error(`No job for Cron Trigger "${controller.cron}"`);
    }
  };
}
