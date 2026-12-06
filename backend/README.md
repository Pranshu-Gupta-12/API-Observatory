# API Observability Platform

A backend service that simulates a SaaS API monitoring product (Datadog/UptimeRobot style). Registers services, pings them every minute concurrently, and exposes uptime/latency analytics.

## Stack

Node.js, Express, PostgreSQL (pg), Axios, node-cron

## Setup

1. Install dependencies

```
npm install
```

2. Create a PostgreSQL database

```
createdb api_observability
```

3. Copy environment file and edit if needed

```
cp .env.example .env
```

4. Run the schema migration

```
npm run migrate
```

5. Optionally seed sample services

```
npm run seed
```

6. Start the server

```
npm start
```

The API runs on `http://localhost:3000`. Monitoring itself runs in the Cloudflare Worker (`../worker`). For local development without the Worker, set `ENABLE_LOCAL_CRON=true` in `.env`: Express then pings every registered service on `CRON_SCHEDULE` (every minute by default) and writes results to `service_logs`. The local cron is off by default, so Express and the Worker never both check APIs.

## API Endpoints

### GET /api/services

Returns all registered services.

### POST /api/services

Registers a new service to monitor.

Body:

```json
{ "name": "GitHub API", "url": "https://api.github.com" }
```

### GET /api/services/:id/logs

Returns paginated logs plus analytics for a service.

Query params: `page` (default 1), `limit` (default 50)

Response shape:

```json
{
  "success": true,
  "data": {
    "logs": [],
    "pagination": { "page": 1, "limit": 50, "totalCount": 0, "totalPages": 0 },
    "analytics": {
      "latestStatus": "UP",
      "latestStatusCode": 200,
      "avgResponseTimeMs": 123.45,
      "lastSuccessfulCheck": "2026-06-21T10:00:00.000Z",
      "lastFailedCheck": null,
      "uptimePercentage24h": 99.5
    }
  }
}
```

## Manual Testing

Register a service:

```
curl -X POST http://localhost:3000/api/services -H "Content-Type: application/json" -d '{"name":"HTTPBin","url":"https://httpbin.org/get"}'
```

List services:

```
curl http://localhost:3000/api/services
```

Fetch logs after at least one check (local cron or Worker run):

```
curl http://localhost:3000/api/services/1/logs
```

## Running the tests

The tests send real HTTP requests to the Express app and use a real PostgreSQL test database, separate from your development database.

1. Set `TEST_DATABASE_URL` in `.env` (see `.env.example`). The database name must end in `_test`, because the tests wipe it. It is created automatically if it does not exist, and all migrations are applied before the tests run.
2. Run:

```
npm test
```

## Migrations

`npm run migrate` applies every numbered file in `src/db/migrations/` (`001_...sql`, `002_...sql`, ...) in order, each in its own transaction. Applied migrations are recorded in the `schema_migrations` table, so each one runs exactly once. To change the schema, add a new numbered file; never edit one that has already been applied.
