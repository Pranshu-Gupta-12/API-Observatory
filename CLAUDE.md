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
- `backend/README.md` describes a testing strategy, but `backend/tests/` is empty and there is no `test` script yet.
- `frontend/src/mockData.js` holds the real date-formatting helpers used by the components. The app reads live data from the backend.
