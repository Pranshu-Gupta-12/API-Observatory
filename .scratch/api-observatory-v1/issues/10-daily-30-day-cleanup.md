# 10 â€” Daily 30-day cleanup

Status: resolved
Blocked by: 09
Spec: ../spec.md

## What to build

A second, daily Cron Trigger on the Worker calls a retention function that, through the same database adapter, deletes logs older than the retention period (30 days, configurable).

## Acceptance criteria

- [x] Worker test: logs older than 30 days are deleted, newer ones are kept.
- [x] The scheduled handler routes each Cron Trigger to the right function.

## User stories covered

38

## Comments

**Resolved.** A second Cron Trigger `0 3 * * *` (daily, 03:00 UTC) is in `worker/wrangler.jsonc`. `src/scheduledHandler.js` routes each trigger by `controller.cron`: `*/15 * * * *` goes to `runMonitoringCycle` and `0 3 * * *` goes to `runRetention`. Any other cron string throws, so a schedule changed in only one place fails loudly instead of doing nothing. `src/index.js` now only builds the dependencies (Neon adapter, fetch, clock, `PING_TIMEOUT_MS`, `RETENTION_DAYS`).

`runRetention({ db, now, retentionDays = 30 })` calls the adapter's third operation, `deleteLogsOlderThan(cutoff)`. That is one statement, `WITH deleted AS (DELETE … WHERE created_at < $1 RETURNING 1) SELECT COUNT(*)`, so it uses one database request and returns only the count. It goes by `created_at` (the actual check time), so rows from before the Worker (`run_time` NULL) are cleaned up too. `RETENTION_DAYS` is a var in `wrangler.jsonc` (default 30). The Worker role from ticket 09 already has `DELETE` on `service_logs`.

Tests: 6 new Worker tests (now 25):
- old logs deleted and newer kept, including both sides of the 30-day line
- a configurable period
- the 15-minute trigger runs a check
- the daily trigger deletes and makes no fetch
- an unknown trigger throws
- `wrangler.jsonc` crons equal the routes

Breaking a route on purpose, or removing the daily cron from `wrangler.jsonc`, turns a test red.

Checked locally in the real Workers runtime (`wrangler dev --test-scheduled` plus the local SQL proxy, on the test DB). The daily trigger deleted the 40- and 31-day-old logs and kept the 2-day-old one, giving `{"cron":"0 3 * * *","deleted":2}`. The 15-minute trigger then checked example.com, and an unknown cron failed with "No job for Cron Trigger". The test DB was emptied afterwards and all processes stopped.

