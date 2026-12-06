require('dotenv').config();

const DEFAULT_TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/api_observability_test';

function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `TEST_DATABASE_URL must point to a database whose name ends in "_test" (got "${databaseName}"). ` +
        'Tests wipe this database between runs.'
    );
  }
  return url;
}

module.exports = { testDatabaseUrl };
