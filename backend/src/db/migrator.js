const fs = require('fs');
const path = require('path');

const DEFAULT_DIRECTORY = path.join(__dirname, 'migrations');
const MIGRATION_FILE = /^\d+_.+\.sql$/;

function listMigrationFiles(directory) {
  return fs
    .readdirSync(directory)
    .filter((name) => MIGRATION_FILE.test(name))
    .sort();
}

async function findAppliedMigrations(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const { rows } = await client.query('SELECT name FROM schema_migrations');
  return new Set(rows.map((row) => row.name));
}

async function applyMigration(client, directory, name) {
  const sql = fs.readFileSync(path.join(directory, name), 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    err.message = `Migration ${name} failed: ${err.message}`;
    throw err;
  }
}

/**
 * Applies every numbered migration in `directory` that has not run yet, in filename order,
 * each in its own transaction. Returns the names of the migrations applied by this call.
 */
async function runMigrations(pool, { directory = DEFAULT_DIRECTORY } = {}) {
  const client = await pool.connect();
  try {
    const alreadyApplied = await findAppliedMigrations(client);
    const pending = listMigrationFiles(directory).filter((name) => !alreadyApplied.has(name));
    for (const name of pending) {
      await applyMigration(client, directory, name);
    }
    return pending;
  } finally {
    client.release();
  }
}

module.exports = { runMigrations };
