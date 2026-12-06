# 09 — Cloudflare Worker monitoring

Status: ready-for-agent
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

- [ ] Worker tests cover every case listed in the spec's Testing Decisions, seam 2 (except retention, which is ticket 10).
- [ ] Backend test: local cron flag defaults to off.
- [ ] SQL for a least-privilege Worker database role is written down (created by the user in ticket 12).

## User stories covered

27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 39, 40, 41, 42, 46, 50
