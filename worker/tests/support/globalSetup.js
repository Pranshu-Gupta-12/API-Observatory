import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { testDatabaseUrl } from './testDatabaseUrl.js';

const require = createRequire(import.meta.url);
const { runMigrations } = require('../../../backend/src/db/migrator.js');
const MIGRATIONS = fileURLToPath(new URL('../../../backend/src/db/migrations', import.meta.url));

async function createDatabaseIfMissing(url) {
  const databaseName = new URL(url).pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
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

export default async function globalSetup() {
  const url = testDatabaseUrl();
  await createDatabaseIfMissing(url);
  const pool = new pg.Pool({ connectionString: url });
  try {
    await runMigrations(pool, { directory: MIGRATIONS });
  } finally {
    await pool.end();
  }
}
