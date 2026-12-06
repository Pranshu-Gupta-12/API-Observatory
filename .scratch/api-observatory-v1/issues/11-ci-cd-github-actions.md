# 11 — CI/CD on GitHub Actions

Status: resolved
Blocked by: 01, 02, 09
Spec: ../spec.md

## What to build

- One workflow on push and pull request that runs the backend tests (Postgres service container), the Worker tests and the frontend tests.
- On pushes to `main`, after tests pass, deploy the Worker using a Cloudflare API token stored as a GitHub secret. (Render and Vercel deploy themselves from `main`.)

## Acceptance criteria

- [x] All three suites run and pass in Actions on a push to `test-skills`.
- [x] The deploy job only runs on `main` and only after tests pass; it is skipped cleanly if the secret isn't set yet.
- [x] Required secret names are listed for ticket 12.

## User stories covered

48, 49

## Comments

**Resolved.** `.github/workflows/ci.yml` runs on every push and pull request (Node 24, free GitHub-hosted runners).

- **Backend tests** and **Worker tests** run as separate jobs, in parallel. Each has its own `postgres:17` service container, so the two suites never wipe each other's test database. `TEST_DATABASE_URL` points at the container. The Worker job migrates with `backend/src/db/migrations` through the backend's dependency-free migrator, so it needs no backend install.
- **Frontend tests** run in a third job (Vitest + MSW, no backend).
- **Deploy Worker** `needs` all three jobs and only runs when `github.event_name == 'push' && github.ref == 'refs/heads/main'`. If either secret is missing, it prints a notice ("Worker not deployed") and skips the rest, so the run stays green. Otherwise it runs `npm ci` and `npx wrangler deploy` in `worker/` (Wrangler's version comes from the lockfile). It has `concurrency: deploy-worker` with no cancelling, so two deploys never overlap.

Secrets for ticket 12 (also in `worker/README.md`, "Deploying"):
- GitHub repository secrets `CLOUDFLARE_API_TOKEN` (from the "Edit Cloudflare Workers" token template) and `CLOUDFLARE_ACCOUNT_ID`.
- The Worker's `DATABASE_URL` is a Cloudflare Worker secret set once by hand with `npx wrangler secret put DATABASE_URL`, not a GitHub secret. Deploys keep it.

Checked before pushing: a clean clone (no `.env`, no `node_modules`) passed `npm ci && npm test` in all three folders, giving backend 61, Worker 25 and frontend 14.

First run on GitHub (push to `test-skills`, commit a84e862): Backend, Worker and Frontend tests all passed in about 30 s, and Deploy Worker was skipped because the branch isn't `main`. https://github.com/Pranshu-Gupta-12/API-Observatory/actions/runs/47637030607. The missing-secret path on `main` has not run yet; it first happens when `test-skills` is merged into `main` before ticket 12 adds the secrets.
