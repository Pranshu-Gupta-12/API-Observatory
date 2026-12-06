# CLAUDE.md

## Agent skills

### Issue tracker

Creating, reading or updating an issue → read `docs/agents/issue-tracker.md`. Issues are local markdown under `.scratch/<feature>/`.

### Triage labels

Setting or reading an issue's `Status:` → read `docs/agents/triage-labels.md`.

### Domain docs

Before exploring the codebase → read `docs/agents/domain.md` (single-context layout).

## Gotchas

- The backend serves on port **3000**. The root `README.md` says 5000; the code is the truth.
- Every frontend request goes through `frontend/src/api/client.js`. Its base URL comes from `VITE_API_URL` (build-time), defaulting to `http://localhost:3000`.
- A fresh database needs `npm run migrate` in `backend/` before `npm start`. The backend refuses to boot without `DATABASE_URL`.
- `npm test` in `backend/` needs a reachable Postgres via `TEST_DATABASE_URL` (name must end in `_test`; it is created, migrated and wiped automatically).
- Never edit an applied migration; add a new numbered file in `backend/src/db/migrations/`.
- `npm test` in `frontend/` renders the whole App with the backend faked by MSW (`frontend/src/test/`). Unhandled requests fail the test, so register a handler for every endpoint the flow hits.
