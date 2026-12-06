# 02 — Frontend API client + test setup

Status: ready-for-agent
Blocked by: none
Spec: ../spec.md

## What to build

- One small API client module that every request goes through. Its base address comes from `VITE_API_URL`, defaulting to `http://localhost:3000`. Remove the hardcoded address from `App.jsx`.
- Move the date-formatting helpers out of `mockData.js` into a clearly named utilities module; delete unused mock data.
- Errors from any request are shown to the user, never only logged.
- Add Vitest, React Testing Library and MSW with an `npm test` script in `frontend/`. Tests render the whole App and fake the backend at the network level.
- First tests: dashboard totals and cards from fake data; opening an API's details shows logs and analytics; a failing request shows a readable error.

## Acceptance criteria

- [ ] No hardcoded backend URL remains outside the client module's default.
- [ ] `mockData.js` is gone or contains no helpers used by components.
- [ ] `npm test` in `frontend/` passes.
- [ ] Update the `CLAUDE.md` gotchas that mention the hardcoded URL and `mockData.js`.

## User stories covered

2, 3, 4, 5, 6, 7, 10, 11, 43, 47, 51
