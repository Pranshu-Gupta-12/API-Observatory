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

The API runs on `http://localhost:3000`. Every minute the cron job pings all registered services and writes results to `service_logs`.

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

Fetch logs after waiting at least one cron cycle:

```
curl http://localhost:3000/api/services/1/logs
```

## Testing Strategy

- **Unit tests**: target `monitor.engine.js` (mock `pingUrl` to return UP/DOWN/timeout scenarios and assert `service_logs` writes), `analytics.service.js` (mock repository responses and assert uptime percentage/average math), and `validateRequest.js` middleware.
- **Integration tests**: spin up a test database, run the migration, then hit `app.js` routes directly with `supertest` to verify the full request flow including the database layer.
- **Cron isolation**: `monitor.cron.js` only wires the schedule; `runMonitoringCycle` is exported separately so it can be invoked directly in tests without waiting on real time or `node-cron`.
