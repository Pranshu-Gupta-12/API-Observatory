# 11 — CI/CD on GitHub Actions

Status: ready-for-agent
Blocked by: 01, 02, 09
Spec: ../spec.md

## What to build

- One workflow on push and pull request that runs the backend tests (Postgres service container), the Worker tests and the frontend tests.
- On pushes to `main`, after tests pass, deploy the Worker using a Cloudflare API token stored as a GitHub secret. (Render and Vercel deploy themselves from `main`.)

## Acceptance criteria

- [ ] All three suites run and pass in Actions on a push to `test-skills`.
- [ ] The deploy job only runs on `main` and only after tests pass; it is skipped cleanly if the secret isn't set yet.
- [ ] Required secret names are listed for ticket 12.

## User stories covered

48, 49
