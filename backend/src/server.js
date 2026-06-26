const app = require('./app');
const env = require('./config/env');
const { startMonitoringCron } = require('./jobs/monitor.cron');
const logger = require('./utils/logger');

app.listen(env.port, () => {
  logger.info(`Server running on port ${env.port}`);
  startMonitoringCron();
});
