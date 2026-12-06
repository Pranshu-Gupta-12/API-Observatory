import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// The Worker shares the backend's test database (the schema lives in backend/src/db/migrations).
// TEST_DATABASE_URL may come from the shell or from backend/.env.
const BACKEND_ENV = fileURLToPath(new URL('../../../backend/.env', import.meta.url));
const DEFAULT_TEST_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/api_observability_test';

export function testDatabaseUrl() {
  if (!process.env.TEST_DATABASE_URL && fs.existsSync(BACKEND_ENV)) {
    process.loadEnvFile(BACKEND_ENV);
  }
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
