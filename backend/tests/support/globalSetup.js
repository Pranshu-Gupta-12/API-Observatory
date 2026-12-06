const path = require('path');
const { Client, Pool } = require('pg');
const { testDatabaseUrl } = require('./testDatabaseUrl');
const { runMigrations } = require('../../src/db/migrator');

async function createDatabaseIfMissing(url) {
  const target = new URL(url);
  const databaseName = target.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';

  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);
    if (rowCount === 0) {
      await client.query(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await client.end();
  }
}

module.exports = async function globalSetup() {
  const url = testDatabaseUrl();
  await createDatabaseIfMissing(url);

  const pool = new Pool({ connectionString: url });
  try {
    await runMigrations(pool, { directory: path.join(__dirname, '../../src/db/migrations') });
  } finally {
    await pool.end();
  }
};
