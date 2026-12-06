# 01 — Backend test setup + migration runner

Status: resolved
Blocked by: none
Spec: ../spec.md

## What to build

Give the backend a working test command and a reliable migration runner.

- Add Jest + supertest and an `npm test` script in `backend/`. Tests hit the exported Express app over HTTP against a real, disposable Postgres test database (separate from the dev database) that is migrated before the suite and cleaned between tests.
- Change the migration runner so it applies every numbered migration in order and records each applied migration in a migrations-tracking table, so each one runs exactly once.
- Write the first tests: listing APIs, reading logs-and-analytics (current response shape, uptime and averages), and the migration runner applying each migration once.

## Acceptance criteria

- [x] `npm test` in `backend/` runs the suite against a test database and passes on a fresh clone (setup documented in `backend/README.md`).
- [x] Running migrations twice applies nothing the second time; a new numbered file is picked up on the next run.
- [x] Existing databases that already have the original schema migrate cleanly.
- [x] Tests assert on HTTP responses and database rows only, not internal calls.

## User stories covered

44, 45 (and the test seam 1 foundation for 03–07)

## Comments

**Resolved.** `npm test` in `backend/` runs Jest + supertest (14 tests). `tests/support/globalSetup.js` creates the `_test` database if missing and applies migrations; tests refuse any database whose name doesn't end in `_test`. The runner lives in `backend/src/db/migrator.js` (`runMigrations(pool, { directory })`), records applied files in `schema_migrations`, and runs each file in its own transaction. Verified on the existing dev database: first run recorded `001_init_schema.sql`, second run applied nothing, data intact.
