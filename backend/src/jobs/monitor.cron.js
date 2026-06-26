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

function stopMonitoringCron() {
  if (task) {
    task.stop();
    task = null;
  }
}

module.exports = { startMonitoringCron, stopMonitoringCron };
