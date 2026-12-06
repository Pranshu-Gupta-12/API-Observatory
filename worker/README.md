# API Observatory monitoring Worker

A Cloudflare Worker that checks every monitored API every 15 minutes (Cron Trigger) and writes
the results to Postgres (Neon in production). Once a day it deletes logs older than 30 days. It reads the monitored APIs straight from the
database, so the Express API on Render never has to wake up for monitoring.

## How a run works

`src/index.js` builds the dependencies (database adapter, `fetch`, clock, settings) and hands
each Cron Trigger to `src/scheduledHandler.js`, which routes it by its cron string:

| Cron Trigger | Job |
| --- | --- |
| `*/15 * * * *` | `runMonitoringCycle` in `src/monitoringCycle.js` (below) |
| `0 3 * * *` (03:00 UTC) | `runRetention` in `src/retention.js`: one `DELETE` of logs whose check time is older than `RETENTION_DAYS` (30) |

An unknown cron string fails the invocation instead of doing nothing. `CRONS` in
`src/scheduledHandler.js` must match `triggers.crons` in `wrangler.jsonc`; a test checks this.

A monitoring run:

1. **Claim and list (1 query).** The run inserts its scheduled time into `run_claims`. Only the
   invocation whose insert wins gets the list of APIs; a duplicated or retried invocation of the
   same run gets nothing and stops. A claim older than 10 minutes whose run saved no logs (a
   crashed run) may be taken over.
2. **Check (1 request per API).** `GET` with a 5 s timeout (`PING_TIMEOUT_MS`), redirects not
   followed, body not read, at most 6 checks at once. Latency is measured from when each check
   starts. 2xx/3xx is UP. Any other status, a timeout or a network error is DOWN, with
   "Received status code N", "Request timed out" or the error message. A failing check never
   fails the run.
3. **Save (1 query).** All results in one `INSERT`, unique per (API, run). If the save fails the
   run fails, so Cloudflare may retry.

With the 40-API cap a run makes at most 42 outgoing requests (free plan limit: 50).

The database adapter (`src/database.js`) holds the SQL. Production runs it through Neon's
serverless driver over HTTP; the tests run the same SQL through node-postgres.

## Tests

```
npm install
npm test
```

The tests call `runMonitoringCycle`, `runRetention` and the scheduled handler directly with a fake `fetch` (no network) and the
node-postgres adapter on the backend's test database. They use `TEST_DATABASE_URL` from the
shell or from `../backend/.env` (the name must end in `_test`; it is migrated with the backend's
migrations and wiped between tests). Don't run them at the same time as the backend tests.

## Run a scheduled check locally

Wrangler's local mode runs the Worker in the real Workers runtime on your machine. No
Cloudflare account is needed.

1. Apply the migrations to your local database: `npm run migrate` in `../backend`.
2. Start a local stand-in for Neon's HTTP endpoint, pointed at that database:

   ```
   LOCAL_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/api_observability node scripts/local-sql-proxy.js
   ```

   (PowerShell: `$env:LOCAL_DATABASE_URL="..."; node scripts/local-sql-proxy.js`)
3. Create `worker/.dev.vars` (git-ignored):

   ```
   DATABASE_URL=postgresql://local:local@localhost:5432/local
   NEON_FETCH_ENDPOINT=http://127.0.0.1:4444/sql
   ```

   The proxy ignores `DATABASE_URL`, but the driver needs a well-formed one.
4. In another terminal: `npm run dev` (this is `wrangler dev --test-scheduled`).
5. Trigger a run: `curl "http://127.0.0.1:8787/__scheduled?cron=*/15+*+*+*+*"`.
   The Wrangler terminal prints a summary such as
   `{"event":"monitoring-run","claimed":true,"checked":5,"up":4,"down":1}`, and new rows appear in
   `service_logs`.

To run the daily cleanup instead: `curl "http://127.0.0.1:8787/__scheduled?cron=0+3+*+*+*"`
(prints `{"cron":"0 3 * * *","deleted":N}`).

Each local trigger uses the current time as its scheduled time, so every trigger is a new run.
Note that the run really calls the monitored URLs, and that the local cron in Express should stay
off (`ENABLE_LOCAL_CRON` unset) so the two don't both write logs.

## Configuration

| Name | Where | Default |
| --- | --- | --- |
| `DATABASE_URL` | Worker secret (`npx wrangler secret put DATABASE_URL`) | none, required |
| `PING_TIMEOUT_MS` | `vars` in `wrangler.jsonc` | `5000` |
| `RETENTION_DAYS` | `vars` in `wrangler.jsonc` | `30` |
| `NEON_FETCH_ENDPOINT` | `.dev.vars`, local development only | unset (Neon) |

The schedules are `triggers.crons` in `wrangler.jsonc` (keep `CRONS` in `src/scheduledHandler.js` in step).

## Deploying (GitHub Actions)

`.github/workflows/ci.yml` runs the backend, Worker and frontend tests on every push and pull
request. On a push to `main`, once all three pass, it runs `npx wrangler deploy` here. Until the
secrets below exist, the deploy job is skipped with a notice and the run stays green.

GitHub repository secrets (Settings → Secrets and variables → Actions):

| Secret | What it is |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | A Cloudflare API token made from the "Edit Cloudflare Workers" template |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID (Workers & Pages overview page) |

The Worker's own `DATABASE_URL` is not a GitHub secret: set it once with
`npx wrangler secret put DATABASE_URL` (the `api_observatory_worker` role's Neon connection
string). Deploys keep it.

## Database role

The Worker should connect as a role that can only read monitored APIs, write logs and run claims,
and delete old logs. `sql/worker-role.sql` creates it (run once in Neon's SQL editor before the
first deploy).

## Known limit: DNS rebinding

URLs are checked against private and internal addresses when they are added (backend, ticket 05),
but the Worker's `fetch` has no hook to re-check what a hostname resolves to at request time. A
hostname that later starts resolving to an internal address would be called. On Cloudflare the
request leaves from Cloudflare's network, not from the database's or Render's network, which
limits what it could reach.
