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

async function create(name, url) {
  const result = await query(
    'INSERT INTO services (name, url) VALUES ($1, $2) RETURNING id, name, url, created_at',
    [name, url]
  );
  return result.rows[0];
}

module.exports = { findAll, findById, findByUrl, create };
