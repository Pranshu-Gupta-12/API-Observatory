const { query } = require('../config/db');

async function findAll() {
  const result = await query('SELECT id, name, url, created_at FROM services ORDER BY created_at DESC');
  return result.rows;
}

async function findById(id) {
  const result = await query('SELECT id, name, url, created_at FROM services WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function findByUrl(url) {
  const result = await query('SELECT id, name, url, created_at FROM services WHERE url = $1', [url]);
  return result.rows[0] || null;
}

async function count() {
  const result = await query('SELECT count(*)::int AS count FROM services');
  return result.rows[0].count;
}

async function create(name, url) {
  const result = await query(
    'INSERT INTO services (name, url) VALUES ($1, $2) RETURNING id, name, url, created_at',
    [name, url]
  );
  return result.rows[0];
}

// service_logs rows go with it (ON DELETE CASCADE). Returns false when no such service exists.
async function remove(id) {
  const result = await query('DELETE FROM services WHERE id = $1', [id]);
  return result.rowCount > 0;
}

module.exports = { findAll, findById, findByUrl, count, create, remove };
