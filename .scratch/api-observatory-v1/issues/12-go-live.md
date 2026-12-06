# 12 — Go live

Status: paused (deployed, then paused by the owner)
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

- [x] Checklist written and reviewed with the owner.
- [ ] Live dashboard URL works and shows checks from the Worker.

## User stories covered

1, and the deployment half of 28 and 49

## Comments

**2026-12-06: deployed, then paused on purpose.** All steps of `go-live-checklist.md` were done:
- Neon `api-observatory` is in ap-southeast-1, with both migrations applied and the `api_observatory_worker` role created.
- Render `https://api-observatory.onrender.com` is set up, and `/health` and `/api/services` were checked.
- Vercel `https://api-observatory-two.vercel.app` shows the dashboard, and adding an API with the admin key worked.
- The Cloudflare Worker `api-observatory-monitor` was deployed by CI from `main` (run 47639206293, attempt 5).

The owner then paused it before the first scheduled check (15:15 UTC). They removed the Worker's Cron Triggers and suspended the Render service. Neon scales to zero by itself, and the Vercel page is static. So the second acceptance box (a check from the Worker on the live dashboard) is **not verified yet**.

Lessons for the checklist:
- A GitHub secret pasted with a leading space broke `wrangler deploy` ("Invalid account ID"). The workflow now strips whitespace from both Cloudflare secrets (commit 5f6428e, on `test-skills` only so far).
- Secrets were pasted into the chat twice. The Worker role's password was rotated. The `neondb_owner` password was **not** rotated, by the owner's choice.

To resume:
1. Render → **Resume Web Service**.
2. GitHub → Actions → latest `main` run → **Re-run all jobs**. This redeploys the Worker with both Cron Triggers.
3. After the next quarter hour, check that a card shows a status and a time.

Note that any push to `main` redeploys the Worker and turns its schedules back on.

