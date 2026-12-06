# 09 â€” Cloudflare Worker monitoring

Status: resolved
Blocked by: 01
Spec: ../spec.md

## What to build

**Migration** (uses the runner from 01): a run-claims table keyed by the run's scheduled time with a claimed-at timestamp; a nullable run-time column on service logs with a uniqueness rule over (service, run time).

**Worker** (new project, separate from the backend):

- A 15-minute Cron Trigger whose handler is a thin wrapper around one monitoring-cycle function. The function takes its dependencies explicitly (database adapter, fetch, scheduled time from the controller, clock) and returns a run summary.
- Database adapter with the same SQL for two implementations (Neon serverless driver in production, node-postgres in tests): (1) claim the slot and return the monitored APIs in one query, insert ignoring conflict and return APIs only if this run's insert won; a claim older than 10 minutes with no logs for that run may be taken over; (2) save all results in one statement.
- Checks: fetch with a 5 s timeout signal (configurable), `redirect: "manual"`, body not read; at most 6 in flight; each latency timer starts when that check starts. 2xx/3xx is UP; anything else, timeout or network error is DOWN with "Request timed out", "Received status code N" or the error message. A check never fails the run; a failed save makes the run fail so Cloudflare may retry.
- Worker `npm test` and a documented way to trigger a scheduled run locally.

**Express**: the existing cron only runs when `ENABLE_LOCAL_CRON` is set (default off).

## Acceptance criteria

- [x] Worker tests cover every case listed in the spec's Testing Decisions, seam 2 (except retention, which is ticket 10).
- [x] Backend test: local cron flag defaults to off.
- [x] SQL for a least-privilege Worker database role is written down (created by the user in ticket 12).

## User stories covered

27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 46, 50

## Comments

**Resolved.** New Worker project in `worker/` (README there). `src/index.js` is a thin `scheduled` handler; `runMonitoringCycle` in `src/monitoringCycle.js` takes `{ db, fetch, scheduledTime, now, timeoutMs }` and returns `{ claimed, checked, up, down }`. `src/database.js` holds the SQL behind two operations, `claimRunAndListApis` and `saveResults`. Production runs the SQL through Neon's HTTP driver (`sql.query`), tests through node-postgres.

Migration `002_worker_monitoring.sql`: `run_claims(scheduled_time PK, claimed_at)`, nullable `service_logs.run_time`, and `UNIQUE (service_id, run_time)`.

Claim and list is one statement: `INSERT … ON CONFLICT DO UPDATE … WHERE` (the claim is older than 10 minutes and its run has no logs), then the APIs are listed only if a row came back. Save is one `INSERT … SELECT FROM UNNEST(…) JOIN services … ON CONFLICT DO NOTHING`. The join skips an API deleted mid-run instead of failing the whole save on the foreign key.

Express: the cron starts only when `ENABLE_LOCAL_CRON=true` (`startLocalCronIfEnabled`). **This changes local behaviour:** the backend no longer checks APIs unless that line is added to `backend/.env`.

Tests: 19 Worker tests (`npm test` in `worker/`) at seam 2, using a fake fetch and no network. They cover every case in the spec's seam 2 list except retention (ticket 10). There are also tests for two simultaneous invocations, an API deleted mid-run, and a run with no APIs. Some tests passed when first written because the first slice's SQL already handled them. Each was then checked by breaking the SQL or code on purpose: the stale rule, the logs-exist rule, the conflict rule, the services join, always-claim, and a timer started at queue time. Every break turned a test red. There are also 5 backend tests for the flag (backend now 61).

Role: `worker/sql/worker-role.sql`. It was checked on the test DB: a full run, a duplicate run and a retention delete work as that role. Changing `services`, `DROP` and reading `schema_migrations` are refused. The role was dropped afterwards.

Checked locally in the real Workers runtime (`wrangler dev --test-scheduled`, no account). A small proxy (`worker/scripts/local-sql-proxy.js`) stands in for Neon's HTTP endpoint and sends the SQL to local Postgres. One triggered run against 5 real URLs gave: example.com 200 UP, http://github.com 301 UP (not followed), a Google 404 DOWN, a closed port "Request timed out" after 5 s, and an unknown host DOWN with the network error. The Neon driver's array parameters worked. A duplicate trigger with the same scheduled time couldn't be done locally (local `__scheduled` always uses the current time), so only the tests cover it.

Open points:
- **DNS rebinding:** URLs are checked when they are added, but `fetch` in a Worker has no DNS lookup hook, so a hostname that later resolves to an internal address is not re-checked at request time (`lookupSafeAddresses` from ticket 07 can't be used here). This is not solved; requests leave from Cloudflare's network.
- **Retry timing:** a run whose save failed keeps its claim, so a retry is refused for 10 minutes and only takes over after that.
- Not checked: the real Cloudflare CPU limit (10 ms) and Neon itself (ticket 12).

