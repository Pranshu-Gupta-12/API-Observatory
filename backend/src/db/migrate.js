const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function migrate() {
  const sqlPath = path.join(__dirname, 'migrations', '001_init_schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  try {
    await pool.query(sql);
    console.log('Migration completed successfully');
  } catch (err) {
    console.error('Migration failed', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
