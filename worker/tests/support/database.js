import pg from 'pg';
import { testDatabaseUrl } from './testDatabaseUrl.js';
import { createMonitorDatabase } from '../../src/database.js';

export const pool = new pg.Pool({ connectionString: testDatabaseUrl() });

// The node-postgres adapter: same SQL as production, different driver.
export function runQueryWithPg(text, params) {
  return pool.query(text, params).then((result) => result.rows);
}

export function testMonitorDatabase(runQuery = runQueryWithPg) {
  return createMonitorDatabase(runQuery);
}

export async function resetDatabase() {
  await pool.query('TRUNCATE services, service_logs, run_claims RESTART IDENTITY CASCADE');
}

export async function addApi(name, url) {
  const { rows } = await pool.query('INSERT INTO services (name, url) VALUES ($1, $2) RETURNING id', [name, url]);
  return rows[0].id;
}

export async function logsFor(serviceId) {
  const { rows } = await pool.query(
    `SELECT status_code, response_time_ms, uptime_status, error_message, run_time
     FROM service_logs WHERE service_id = $1 ORDER BY id`,
    [serviceId]
  );
  return rows;
}

export async function countLogs() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM service_logs');
  return rows[0].n;
}

export async function addLog(serviceId, createdAt) {
  await pool.query(
    `INSERT INTO service_logs (service_id, status_code, response_time_ms, uptime_status, created_at)
     VALUES ($1, 200, 50, 'UP', $2)`,
    [serviceId, new Date(createdAt)]
  );
}

export async function logTimes(serviceId) {
  const { rows } = await pool.query('SELECT created_at FROM service_logs WHERE service_id = $1 ORDER BY created_at', [
    serviceId
  ]);
  return rows.map((row) => row.created_at.toISOString());
}
