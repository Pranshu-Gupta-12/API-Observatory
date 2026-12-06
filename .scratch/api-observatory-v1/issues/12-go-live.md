# 12 — Go live

Status: ready-for-human
Blocked by: 03, 04, 05, 06, 07, 08, 09, 10, 11
Spec: ../spec.md

## What to build

The account and secret steps only the owner can do, all on free tiers (no card-requiring trials):

- Create Neon, Render, Vercel and Cloudflare accounts; create the Neon database and run migrations against it.
- Create the least-privilege Worker database role (SQL from ticket 09).
- Set secrets: backend `DATABASE_URL`, `ADMIN_API_KEY` (local cron left off); frontend `VITE_API_URL`; Worker database URL secret; GitHub secret for the Cloudflare API token.
- Connect Render and Vercel to `main`.

The agent's part: write a step-by-step checklist (`go-live-checklist.md` next to this file) covering every step above with where to click and what to paste, plus how to check it worked (dashboard loads, a Worker run writes logs, CPU time in the Cloudflare dashboard stays under 10 ms).

## Acceptance criteria

- [ ] Checklist written and reviewed with the owner.
- [ ] Live dashboard URL works and shows checks from the Worker.

## User stories covered

1, and the deployment half of 28 and 49
