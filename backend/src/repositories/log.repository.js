const { query } = require('../config/db');

async function create(serviceId, statusCode, responseTimeMs, uptimeStatus, errorMessage) {
  const result = await query(
    `INSERT INTO service_logs (service_id, status_code, response_time_ms, uptime_status, error_message)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, service_id, status_code, response_time_ms, uptime_status, error_message, created_at`,
    [serviceId, statusCode, responseTimeMs, uptimeStatus, errorMessage]
  );
  return result.rows[0];
}

async function findByServiceId(serviceId, limit, offset) {
  const result = await query(
    `SELECT id, service_id, status_code, response_time_ms, uptime_status, error_message, created_at
     FROM service_logs WHERE service_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
    [serviceId, limit, offset]
  );
  return result.rows;
}

async function findLatestByServiceId(serviceId) {
  const result = await query(
    `SELECT id, service_id, status_code, response_time_ms, uptime_status, error_message, created_at
     FROM service_logs WHERE service_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [serviceId]
  );
  return result.rows[0] || null;
}

async function findLastSuccessful(serviceId) {
  const result = await query(
    `SELECT created_at FROM service_logs
     WHERE service_id = $1 AND uptime_status = 'UP' ORDER BY created_at DESC LIMIT 1`,
    [serviceId]
  );
  return result.rows[0] || null;
}

async function findLastFailed(serviceId) {
  const result = await query(
    `SELECT created_at FROM service_logs
     WHERE service_id = $1 AND uptime_status = 'DOWN' ORDER BY created_at DESC LIMIT 1`,
    [serviceId]
  );
  return result.rows[0] || null;
}

async function getAverageResponseTime(serviceId) {
  const result = await query(
    `SELECT AVG(response_time_ms) AS avg_response_time FROM service_logs
     WHERE service_id = $1 AND response_time_ms IS NOT NULL`,
    [serviceId]
  );
  return result.rows[0].avg_response_time;
}

async function getUptimePercentage(serviceId, sinceHours) {
  const result = await query(
    `SELECT
       COUNT(*) FILTER (WHERE uptime_status = 'UP') AS up_count,
       COUNT(*) AS total_count
     FROM service_logs
     WHERE service_id = $1 AND created_at >= NOW() - ($2 || ' hours')::INTERVAL`,
    [serviceId, sinceHours]
  );
  return result.rows[0];
}

async function countByServiceId(serviceId) {
  const result = await query('SELECT COUNT(*) AS count FROM service_logs WHERE service_id = $1', [serviceId]);
  return parseInt(result.rows[0].count, 10);
}

module.exports = {
  create,
  findByServiceId,
  findLatestByServiceId,
  findLastSuccessful,
  findLastFailed,
  getAverageResponseTime,
  getUptimePercentage,
  countByServiceId
};
