# API Observatory

[![CI](https://github.com/Pranshu-Gupta-12/API-Observatory/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Pranshu-Gupta-12/API-Observatory/actions/workflows/ci.yml)

An API uptime monitor: register HTTP endpoints, and every 15 minutes they are checked for status and
response time. A dashboard shows the current status of each API, its check history, a response-time
chart and 24-hour uptime.

**Live demo:** https://api-observatory-two.vercel.app

It runs entirely on free hosting tiers, so the first page load can take up to a minute while the backend
wakes up (the dashboard says so and retries by itself). Visitors can look around; only the owner,
with an admin key, can add or delete APIs.

---

## How it works

```mermaid
flowchart LR
    Browser["Visitor's browser"] -->|loads the dashboard| Vercel["Vercel<br/>React dashboard"]
    Browser -->|"REST API (read; add/delete with admin key)"| Render["Render<br/>Express API"]
    Render -->|SQL| Neon[("Neon<br/>PostgreSQL")]
    Cron["Cloudflare Cron Trigger<br/>every 15 min + daily"] --> Worker["Cloudflare Worker<br/>monitor"]
    Worker -->|"1 query: claim run + list APIs<br/>1 query: save all results"| Neon
    Worker -->|"1 GET per API"| APIs["Monitored APIs"]
```

- **Dashboard** (`frontend/`): React + Vite, hosted on Vercel. It only talks to the Express API.
- **API** (`backend/`): Express on Render. Lists APIs and their logs and analytics; adds and deletes
  APIs (admin key required). It does not run checks in production.
- **Monitor** (`worker/`): a Cloudflare Worker started by Cron Triggers. Every 15 minutes it reads the
  monitored APIs straight from the database, checks them, and saves all results in one write. Once a
  day it deletes logs older than 30 days.
- **Database**: PostgreSQL on Neon.

### UP and DOWN

Each check is one `GET` with a 5-second timeout. Redirects are not followed and the response body is
not read.

- **UP**: the API answered with a 2xx or 3xx status.
- **DOWN**: any other status ("Received status code 503"), a timeout ("Request timed out") or a
  network error (its message).

Latency is the time until the response headers arrived, measured from Cloudflare's network, so it
differs from what you'd measure from your own machine.

## Designing for free tiers

The budget is zero, and each free tier has a hard limit. The design works around them:

| Limit | Consequence | Design choice |
| --- | --- | --- |
| Render's free backend sleeps after 15 min without traffic | A monitor inside Express would stop when nobody visits | Monitoring runs in a Cloudflare Worker; Render only wakes for visitors, and the dashboard shows a "waking up" message while it does |
| Neon's free plan has about 100 compute-hours a month and suspends after 5 idle minutes | Checking every minute would keep the database awake all month | Checks every 15 minutes (about 60 compute-hours a month), and each run uses only 2 queries |
| Cloudflare's free Workers allow 50 outgoing requests and about 10 ms CPU per run, and 6 connections waiting for headers | Each API costs one request per run | At most 40 APIs (40 checks + 2 queries = 42 requests), at most 6 checks at once, no redirects followed (each hop would cost a request) |
| Cloudflare may run a Cron Trigger late, twice, or retry it | Duplicate checks or duplicate log rows | A run first claims its scheduled time slot in the database; log rows are unique per API and run. A claim left by a crashed run can be taken over after 10 minutes |
| Neon's free storage is limited | Logs grow forever | Logs older than 30 days are deleted daily |

Other safeguards:

- **Read-only demo.** Adding and deleting need the `X-Admin-Key` header; reading is public.
- **No internal addresses.** Only `http`/`https` URLs are accepted, and URLs that are, or resolve to,
  private, loopback, link-local or other reserved addresses (IPv4 and IPv6) are rejected, so the monitor
  can't be used to probe internal networks.
- **Least privilege.** The Worker connects with a database role that can only read APIs and write
  logs and run claims (`worker/sql/worker-role.sql`).

## Run it locally

You need **Node.js 22 or newer** (CI uses 24) and **PostgreSQL** running on your machine. The commands
are for PowerShell; on macOS/Linux use `cp` instead of `Copy-Item`.

1. Clone the repository:

   ```
   git clone https://github.com/Pranshu-Gupta-12/API-Observatory.git
   cd API-Observatory
   ```

2. Create the database (any name works; it must match `DATABASE_URL` in step 3):

   ```
   psql -U postgres -c "CREATE DATABASE api_observability"
   ```

   (If `psql` isn't found, create the database in pgAdmin instead: right-click **Databases** →
   **Create** → **Database…**.)

3. Set up and start the backend:

   ```
   cd backend
   npm install
   Copy-Item .env.example .env
   ```

   Open `backend/.env` and check:
   - `DATABASE_URL` points at your database (user, password and name);
   - `ADMIN_API_KEY` is a secret of your choice (the dashboard asks for it when you add an API);
   - `ENABLE_LOCAL_CRON=true` if you want Express to check your APIs (every minute by default), since
     the Cloudflare Worker doesn't run locally.

   Then:

   ```
   npm run migrate
   npm start
   ```

   The API runs on http://localhost:3000 (`/health` answers `{"success":true,"status":"healthy"}`).

4. In a second terminal, start the dashboard:

   ```
   cd frontend
   npm install
   npm run dev
   ```

   Open http://localhost:5173. Click **Add API**, enter your admin key and a URL such as
   `https://example.com`. With the local cron on, its status appears within a minute or two.

To run the real Worker locally instead of the Express cron, see [worker/README.md](worker/README.md).

## Tests

Each part has its own test suite, and GitHub Actions runs all three on every push and pull request.
Pushes to `main` then deploy the Worker.

| Part | Command | What it tests |
| --- | --- | --- |
| `backend/` | `npm test` | The Express app over real HTTP (Jest + Supertest) against a real PostgreSQL test database: listing, adding, deleting, admin key, URL safety, duplicates, the 40-API limit, logs and analytics, migrations |
| `worker/` | `npm test` | The monitoring run and the daily cleanup, called directly with a fake `fetch` and the real SQL on the test database (Jest) |
| `frontend/` | `npm test` | The whole dashboard in a simulated browser with the backend faked at the network level (Vitest, Testing Library, MSW) |

The backend and Worker tests need `TEST_DATABASE_URL` in `backend/.env`; the database name must end in
`_test` (it is created, migrated and wiped automatically). No test makes real network calls.

## Project structure

```
API-Observatory/
├── backend/                 Express API (Render)
│   ├── src/
│   │   ├── config/          environment and database pool
│   │   ├── controllers/     HTTP handlers
│   │   ├── db/              migration runner, migrations/, seed
│   │   ├── jobs/            local-only monitoring cron
│   │   ├── middleware/      admin key, validation, errors
│   │   ├── repositories/    SQL queries
│   │   ├── routes/
│   │   ├── services/        business logic and analytics
│   │   └── utils/           HTTP client, URL safety checks, logger
│   └── tests/
├── frontend/                React dashboard (Vercel)
│   └── src/
│       ├── api/client.js    every request to the backend, wake-up retry, admin key
│       ├── *.jsx            App, cards, details panel, dialogs, chart
│       ├── utils/           date formatting
│       └── test/            MSW fake backend
├── worker/                  Cloudflare Worker (monitoring)
│   ├── src/                 scheduled handler, monitoring run, cleanup, database adapter
│   ├── sql/                 least-privilege database role
│   ├── scripts/             local stand-in for Neon's HTTP endpoint
│   └── tests/
└── .github/workflows/ci.yml tests on every push; Worker deploy from main
```

API endpoints are documented in [backend/README.md](backend/README.md).

## Known limitations

- **DNS rebinding.** URLs are checked when they are added, but the Worker's `fetch` cannot re-check
  what a hostname resolves to at request time. A hostname that later points to an internal address
  would be called (from Cloudflare's network, not from inside a private network).
- **CPU time.** Cloudflare's free plan allows about 10 ms of CPU per run; this is watched in the
  Cloudflare dashboard rather than tested automatically.
- **Retry timing.** If saving a run's results fails, a retry can only take the run over after
  10 minutes.

## Future improvements

- Alerts by email, Slack or Discord
- Live updates over WebSockets
- SLOW / DEGRADED states, or several failed checks before DOWN
- Pausing monitoring for an API without deleting it, and editing an API's name or URL
- Per-API settings: HTTP method, expected status, timeout
- More than 40 APIs (for example, checking groups in alternating runs)
- Downsampling old data into hourly averages
- User accounts and multi-tenancy
- Docker, Kubernetes, Prometheus and Grafana
- Moving the whole API onto Cloudflare Workers

## Author

**Pranshu Gupta**: https://github.com/Pranshu-Gupta-12

## License

This project is for educational and portfolio purposes.
