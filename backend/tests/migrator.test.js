const fs = require('fs');
const os = require('os');
const path = require('path');
const { Pool } = require('pg');
const { testDatabaseUrl } = require('./support/testDatabaseUrl');
const { runMigrations } = require('../src/db/migrator');

const SCHEMA = 'migrator_test';
const REAL_MIGRATIONS = path.join(__dirname, '../src/db/migrations');

let pool;
let directory;

function writeMigration(name, sql) {
  fs.writeFileSync(path.join(directory, name), sql);
}

async function count(table) {
  const { rows } = await pool.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
  return rows[0].n;
}

beforeAll(() => {
  pool = new Pool({ connectionString: testDatabaseUrl(), options: `-c search_path=${SCHEMA}` });
});

beforeEach(async () => {
  await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}`);
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'migrations-'));
});

afterEach(() => {
  fs.rmSync(directory, { recursive: true, force: true });
});

afterAll(async () => {
  await pool.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
  await pool.end();
});

test('applies every numbered migration in order on an empty database', async () => {
  writeMigration('002_add_row.sql', "INSERT INTO things (label) VALUES ('first');");
  writeMigration('001_create_table.sql', 'CREATE TABLE things (label TEXT NOT NULL);');

  const applied = await runMigrations(pool, { directory });

  expect(applied).toEqual(['001_create_table.sql', '002_add_row.sql']);
  expect(await count('things')).toBe(1);
});

test('running again applies nothing', async () => {
  writeMigration('001_create_table.sql', 'CREATE TABLE things (label TEXT NOT NULL);');
  writeMigration('002_add_row.sql', "INSERT INTO things (label) VALUES ('first');");
  await runMigrations(pool, { directory });

  const applied = await runMigrations(pool, { directory });

  expect(applied).toEqual([]);
  expect(await count('things')).toBe(1);
});

test('a new numbered file is picked up on the next run', async () => {
  writeMigration('001_create_table.sql', 'CREATE TABLE things (label TEXT NOT NULL);');
  await runMigrations(pool, { directory });
  writeMigration('002_add_row.sql', "INSERT INTO things (label) VALUES ('first');");

  const applied = await runMigrations(pool, { directory });

  expect(applied).toEqual(['002_add_row.sql']);
  expect(await count('things')).toBe(1);
});

test('ignores files that are not numbered .sql migrations', async () => {
  writeMigration('001_create_table.sql', 'CREATE TABLE things (label TEXT NOT NULL);');
  writeMigration('README.md', 'not a migration');
  writeMigration('notes.sql', 'THIS IS NOT SQL;');

  const applied = await runMigrations(pool, { directory });

  expect(applied).toEqual(['001_create_table.sql']);
});

test('a failing migration is rolled back, not recorded, and retried next run', async () => {
  writeMigration('001_create_table.sql', 'CREATE TABLE things (label TEXT NOT NULL);');
  writeMigration('002_broken.sql', "INSERT INTO things (label) VALUES ('half'); SELECT * FROM missing_table;");

  await expect(runMigrations(pool, { directory })).rejects.toThrow(/missing_table/);
  expect(await count('things')).toBe(0);

  writeMigration('002_broken.sql', "INSERT INTO things (label) VALUES ('fixed');");
  const applied = await runMigrations(pool, { directory });

  expect(applied).toEqual(['002_broken.sql']);
  expect(await count('things')).toBe(1);
});

test('a database created before migrations were tracked upgrades cleanly and keeps its data', async () => {
  const initialSchema = fs.readFileSync(path.join(REAL_MIGRATIONS, '001_init_schema.sql'), 'utf8');
  await pool.query(initialSchema);
  await pool.query("INSERT INTO services (name, url) VALUES ('Existing', 'https://example.com')");

  const applied = await runMigrations(pool, { directory: REAL_MIGRATIONS });

  expect(applied).toContain('001_init_schema.sql');
  expect(await count('services')).toBe(1);
  expect(await runMigrations(pool, { directory: REAL_MIGRATIONS })).toEqual([]);
});
