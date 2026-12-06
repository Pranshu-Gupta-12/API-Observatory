const cron = require('node-cron');
const env = require('../config/env');
const { runMonitoringCycle } = require('./monitor.engine');
const logger = require('../utils/logger');

let task = null;

function startMonitoringCron() {
  if (task) {
    return task;
  }
  task = cron.schedule(env.cronSchedule, async () => {
    try {
      await runMonitoringCycle();
    } catch (err) {
      logger.error('Monitoring cycle failed', err);
    }
  });
  logger.info(`Monitoring cron started with schedule ${env.cronSchedule}`);
  return task;
}

// Returns the cron task, or null when ENABLE_LOCAL_CRON is not "true" (the default).
function startLocalCronIfEnabled() {
  if (!env.enableLocalCron) {
    logger.info('Local monitoring cron is off (set ENABLE_LOCAL_CRON=true to check APIs from Express)');
    return null;
  }
  return startMonitoringCron();
}

function stopMonitoringCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startMonitoringCron, startLocalCronIfEnabled, stopMonitoringCron };
