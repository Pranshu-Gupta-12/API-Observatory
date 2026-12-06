require('dotenv').config();

const env = {
  port: process.env.PORT || 3000,
  databaseUrl: process.env.DATABASE_URL,
  pingTimeoutMs: parseInt(process.env.PING_TIMEOUT_MS, 10) || 5000,
  cronSchedule: process.env.CRON_SCHEDULE || '*/1 * * * *',
  // Monitoring runs in the Cloudflare Worker (worker/). The Express cron is for local development
  // only and stays off unless explicitly enabled, so Express and the Worker never both check APIs.
  enableLocalCron: process.env.ENABLE_LOCAL_CRON === 'true',
  adminApiKey: process.env.ADMIN_API_KEY
};

if (!env.databaseUrl) {
  throw new Error('DATABASE_URL is not defined in environment variables');
}

module.exports = env;
