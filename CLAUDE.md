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
- The frontend hardcodes `http://localhost:3000` in `frontend/src/App.jsx`. A port or host change touches both sides.
- A fresh database needs `npm run migrate` in `backend/` before `npm start`. The backend refuses to boot without `DATABASE_URL`.
- `npm test` in `backend/` needs a reachable Postgres via `TEST_DATABASE_URL` (name must end in `_test`; it is created, migrated and wiped automatically).
- Never edit an applied migration; add a new numbered file in `backend/src/db/migrations/`.
- `frontend/src/mockData.js` holds the real date-formatting helpers used by the components. The app reads live data from the backend.
