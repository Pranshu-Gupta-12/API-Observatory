const { testDatabaseUrl } = require('./testDatabaseUrl');

// Runs before any app module loads, so src/config/env.js picks up the test database.
process.env.DATABASE_URL = testDatabaseUrl();
