const { testDatabaseUrl } = require('./testDatabaseUrl');

// Runs before any app module loads, so src/config/env.js picks up the test database.
process.env.DATABASE_URL = testDatabaseUrl();

// A known admin key for tests; dotenv never overrides a variable that is already set.
process.env.ADMIN_API_KEY = 'test-admin-key';
