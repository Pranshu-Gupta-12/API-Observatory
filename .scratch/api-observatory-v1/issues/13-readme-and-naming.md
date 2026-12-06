# 13 — README rewrite + naming

Status: resolved
Blocked by: 12
Spec: ../spec.md

## What to build

- Name the project "API Observatory" in both READMEs and both package manifests.
- Rewrite the root README: live link, working quickstart on a fresh clone, architecture diagram (Vercel, Render, Neon, Cloudflare Worker), free-tier limits and how the design works around them, UP/DOWN definition, "checks every 15 minutes" (not real time), latency measured from Cloudflare, correct project structure, future improvements (the spec's out-of-scope list), CI badge. Link to the backend README for endpoints.
- Fix the backend README: port 3000, all endpoints including delete, admin-key header, the 40-API limit, the real testing setup.
- Prune `CLAUDE.md` gotchas that are no longer true.

## Acceptance criteria

- [x] Every claim in both READMEs matches the code.
- [x] Following the quickstart on a fresh clone runs the app.

## User stories covered

52, 53, 54, 55, 56, 57, 58, 59, 60, 61

## Comments

**Resolved.** The root `README.md` was rewritten. It has:
- the CI badge and the live link
- a Mermaid architecture diagram (Vercel, Render, Neon, Cloudflare Worker)
- the UP/DOWN rules, and latency measured from Cloudflare
- a "Designing for free tiers" table (each limit, its consequence, and the design choice)
- a Windows-friendly quickstart
- the three test suites and CI
- the project structure
- known limitations (DNS rebinding, CPU time, retry timing)
- the spec's out-of-scope list as future improvements

`backend/README.md` now documents:
- every endpoint, including `GET /health` and `DELETE /api/services/:id`
- the `X-Admin-Key` header and the status codes (400/401/404/409, including the 40-API limit)
- `redirectsTo`
- a configuration table, the test setup, and that the local cron (unlike the Worker) follows redirects

Naming: the backend package is `api-observatory-backend`; the frontend was already `api-observatory`. `CLAUDE.md` drops the stale "README says 5000" gotcha and adds the Worker test DB, `ENABLE_LOCAL_CRON` and "push to main deploys the Worker". The dashboard subtitle no longer says "Real-time monitoring"; it reads "Every registered API, checked every 15 minutes" (frontend tests still 14/14).

Each claim was checked against the code: routes, status codes and messages, response shapes, defaults, the frontend client, the Worker and the workflow.

The quickstart was followed on a fresh clone (no `.env`, no `node_modules`) with a new local database:
- `npm install`, then `.env` from `.env.example` with `ENABLE_LOCAL_CRON=true`
- `npm run migrate` applied 2 migrations, and `npm start` came up
- adding `https://example.com` with the key returned 201; without the key, 401
- the local cron logged UP (about 80 s after adding)
- `npm install` + Vite showed the API as operational in the browser

Ports 3002/5176 were used instead of 3000/5173 so as not to touch the owner's running servers. Everything was stopped and the throwaway database dropped afterwards.

The live link points at the Vercel dashboard. While the deployment is paused (ticket 12), it shows the dashboard's "can't reach the server" message.

