const { pool } = require('../config/db');
const { runMigrations } = require('./migrator');

async function migrate() {
  try {
    const applied = await runMigrations(pool);
    if (applied.length === 0) {
      console.log('Database is up to date, no migrations to apply');
    } else {
      console.log(`Applied ${applied.length} migration(s): ${applied.join(', ')}`);
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
