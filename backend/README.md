# API Observatory: backend

The Express API behind the API Observatory dashboard: it stores the monitored APIs and their check
logs in PostgreSQL and serves them, with analytics, over REST. In production the checks themselves are
run by the Cloudflare Worker in [`../worker`](../worker/README.md); this API never wakes up just to
monitor. See the [root README](../README.md) for the overall design.

## Stack

Node.js, Express, PostgreSQL (`pg`), Axios, node-cron (local development only), Jest + Supertest.

## Setup

1. Install dependencies:

   ```
   npm install
   ```

2. Create a PostgreSQL database, for example:

   ```
   psql -U postgres -c "CREATE DATABASE api_observability"
   ```

3. Create `.env` from the example and edit it (see [Configuration](#configuration)):

   ```
   cp .env.example .env
   ```

   (PowerShell: `Copy-Item .env.example .env`)

4. Create the tables:

   ```
   npm run migrate
   ```

5. Optionally add three sample APIs (GitHub API, JSONPlaceholder, HTTPBin):

   ```
   npm run seed
   ```

6. Start the server:

   ```
   npm start
   ```

   (`npm run dev` restarts it when files change.)

The API runs on `http://localhost:3000` (or `PORT`).

## Configuration

| Variable | Required | Default | Meaning |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | none | PostgreSQL connection string. The server refuses to start without it |
| `PORT` | no | `3000` | HTTP port (Render sets it) |
| `ADMIN_API_KEY` | for writes | none | Secret for adding and deleting APIs. If unset, every add and delete is refused with 401 |
| `ENABLE_LOCAL_CRON` | no | off | `true` makes Express check every API on `CRON_SCHEDULE`. For local development only: in production the Worker checks, and this stays off |
| `CRON_SCHEDULE` | no | `*/1 * * * *` | Schedule of the local cron (cron syntax) |
| `PING_TIMEOUT_MS` | no | `5000` | Timeout of one local-cron check |
| `TEST_DATABASE_URL` | for tests | `postgresql://postgres:postgres@localhost:5432/api_observability_test` | Database used by `npm test`; its name must end in `_test` |

The local cron uses the same UP/DOWN rules as the Worker, with one difference: it follows redirects.

## API endpoints

All responses are JSON with a `success` field. Errors look like
`{ "success": false, "error": "readable message" }`.

### GET /health

Health check (used by Render and by the dashboard's wake-up detection). Not under `/api`.

```json
{ "success": true, "status": "healthy" }
```

### GET /api/services

Lists the monitored APIs.

```json
{
  "success": true,
  "data": [
    { "id": 1, "name": "GitHub API", "url": "https://api.github.com", "created_at": "2026-12-06T10:00:00.000Z" }
  ]
}
```

### POST /api/services

Adds an API to monitor. **Requires the admin key** in the `X-Admin-Key` header.

```json
{ "name": "GitHub API", "url": "https://api.github.com" }
```

- `201`: added. `data` is the new API. If the URL answers with a redirect, `data.redirectsTo` holds
  the target URL, as a hint to register that one instead (the monitor doesn't follow redirects). The
  API is added either way.
- `400`: name missing, URL invalid, not `http`/`https`, or pointing to (or resolving to) a private,
  loopback, link-local or otherwise reserved address.
- `401`: admin key missing or wrong.
- `409`: the URL is already monitored, or 40 APIs are already monitored (the limit that keeps a
  Worker run within Cloudflare's free request budget).

### DELETE /api/services/:id

Deletes an API and all its logs. **Requires the admin key** (`X-Admin-Key`).

- `200`: `{ "success": true }`
- `400`: `id` is not a number. `401`: admin key missing or wrong. `404`: no API with that id.

### GET /api/services/:id/logs

Paginated check logs (newest first) plus analytics for one API.

Query parameters: `page` (default 1), `limit` (default 50).

```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": 10,
        "service_id": 1,
        "status_code": 200,
        "response_time_ms": 123,
        "uptime_status": "UP",
        "error_message": null,
        "created_at": "2026-12-06T10:15:01.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 50, "totalCount": 1, "totalPages": 1 },
    "analytics": {
      "latestStatus": "UP",
      "latestStatusCode": 200,
      "avgResponseTimeMs": 123,
      "lastSuccessfulCheck": "2026-12-06T10:15:01.000Z",
      "lastFailedCheck": null,
      "uptimePercentage24h": 100
    }
  }
}
```

The analytics are `null` while an API has not been checked yet.

## Trying it with curl

```
curl http://localhost:3000/api/services

curl -X POST http://localhost:3000/api/services -H "Content-Type: application/json" -H "X-Admin-Key: YOUR-ADMIN-KEY" -d '{"name":"HTTPBin","url":"https://httpbin.org/get"}'

curl http://localhost:3000/api/services/1/logs

curl -X DELETE http://localhost:3000/api/services/1 -H "X-Admin-Key: YOUR-ADMIN-KEY"
```

Logs appear after the first check: with `ENABLE_LOCAL_CRON=true` locally, or after a Worker run.

## Tests

```
npm test
```

The tests send real HTTP requests to the Express app (Supertest) and use a real PostgreSQL test
database, separate from your development database. Set `TEST_DATABASE_URL` in `.env`; the database
name must end in `_test` because the tests wipe it. It is created if missing, and all migrations are
applied before the tests run. Outgoing HTTP (the redirect check on create) is faked, so no test touches
the network. GitHub Actions runs the same tests on every push.

## Migrations

`npm run migrate` applies every numbered file in `src/db/migrations/` (`001_...sql`, `002_...sql`, ...)
in order, each in its own transaction. Applied migrations are recorded in the `schema_migrations`
table, so each one runs exactly once. To change the schema, add a new numbered file; never edit one that
has already been applied.
