# 02 — Frontend API client + test setup

Status: resolved
Blocked by: none
Spec: ../spec.md

## What to build

- One small API client module that every request goes through. Its base address comes from `VITE_API_URL`, defaulting to `http://localhost:3000`. Remove the hardcoded address from `App.jsx`.
- Move the date-formatting helpers out of `mockData.js` into a clearly named utilities module; delete unused mock data.
- Errors from any request are shown to the user, never only logged.
- Add Vitest, React Testing Library and MSW with an `npm test` script in `frontend/`. Tests render the whole App and fake the backend at the network level.
- First tests: dashboard totals and cards from fake data; opening an API's details shows logs and analytics; a failing request shows a readable error.

## Acceptance criteria

- [x] No hardcoded backend URL remains outside the client module's default.
- [x] `mockData.js` is gone or contains no helpers used by components.
- [x] `npm test` in `frontend/` passes.
- [ ] Update the `CLAUDE.md` gotchas that mention the hardcoded URL and `mockData.js`.

## User stories covered

2, 3, 4, 5, 6, 7, 10, 11, 43, 47, 51

## Comments

**Resolved.** All requests go through `frontend/src/api/client.js` (`fetch`, base URL from `VITE_API_URL`, default `http://localhost:3000`); `axios` was removed. Date helpers moved to `frontend/src/utils/time.js`; `mockData.js` deleted. Request errors show in a dismissible `role="alert"` banner (backend `error` text, or "Could not reach the server…" on network failure). The detail panel is now a labelled dialog and shows the backend's 24h uptime. `npm test` in `frontend/` runs Vitest + RTL + MSW (4 tests: dashboard totals/cards, details logs + analytics, backend error, unreachable backend). Checked by hand against the local backend on port 3000.

Open: the `CLAUDE.md` gotcha update was blocked for the implementing session (instruction file); needs to be applied by the main session.
