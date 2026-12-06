const { pool } = require('../../src/config/db');

async function resetDatabase() {
  await pool.query('TRUNCATE services, service_logs RESTART IDENTITY CASCADE');
}

async function insertLog(serviceId, { status, statusCode = null, responseTimeMs = null, errorMessage = null, createdAt }) {
  await pool.query(
    `INSERT INTO service_logs (service_id, status_code, response_time_ms, uptime_status, error_message, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [serviceId, statusCode, responseTimeMs, status, errorMessage, createdAt]
  );
}

async function closeDatabase() {
  await pool.end();
}

module.exports = { pool, resetDatabase, insertLog, closeDatabase };
