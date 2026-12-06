# 03 — Admin key + delete an API

Status: resolved
Blocked by: 01, 02
Spec: ../spec.md

## What to build

- Backend: a delete endpoint for a monitored API. Deleting removes its history (schema already cascades). Create and delete require the admin key in a request header, compared with `ADMIN_API_KEY`; missing or wrong key returns 401. List and logs stay public.
- Frontend: a delete action on each API with an "Are you sure?" confirmation. The first add or delete prompts for the admin key and stores it in localStorage; the client module sends it as the header. A 401 clears the stored key and asks again.
- The "Add API" button stays visible to visitors (it is protected, not hidden).

## Acceptance criteria

- [x] Backend tests: delete with missing / wrong / correct key (401, 401, success); deleted API's logs are gone; create without a key returns 401.
- [x] Frontend tests: delete asks for confirmation; key is asked once and remembered; a 401 clears the key.
- [x] `ADMIN_API_KEY` documented in the backend env example.

## User stories covered

9, 13, 14, 15, 16, 17

## Comments

**Resolved.** Backend: `DELETE /api/services/:id` (200, or 404 if unknown); logs go with it via the existing cascade. Create and delete pass through `backend/src/middleware/requireAdminKey.js`, which compares the `X-Admin-Key` header with `ADMIN_API_KEY` (constant-time compare). A missing or wrong key gets 401, and so does every write when `ADMIN_API_KEY` is unset. List and logs stay public. Tests set the key in `tests/support/useTestDatabase.js`. 5 new backend tests: create without key, delete with missing, wrong and correct key (history gone), and unknown id.

Frontend: each card has a "Delete <name>" button, which opens an "Are you sure?" dialog. Adds and deletes go through `runAdminAction` in `App.jsx`. With no stored key, it asks for one in an in-app dialog. On a 401 it shows the error and asks again. `client.js` sends `X-Admin-Key` on create and delete, keeps the key in `localStorage` (`apiObservatory.adminKey`), clears it on any 401, and now throws `ApiError` with a `status` (`null` = unreachable). The "Add API" button is still visible to everyone. 3 new App tests: delete asks for confirmation; the key is asked once and remembered across a reload (`vi.resetModules()` + re-import); a rejected key is forgotten. Each one was checked to fail when its behaviour is removed. The test setup now clears `localStorage` after each test, and Vitest's `testTimeout` is 20s because cold runs on this machine take more than 5s.

Checked by hand in the browser against the backend: confirm, then delete; wrong key gives the error and asks again; right key is remembered; add with a remembered key doesn't ask. Port 3000 was already taken by an older backend process started outside this session, so the check ran on port 3001 (`PORT=3001`, `VITE_API_URL=http://localhost:3001`). Restart the backend on 3000 to pick up the new code, and add `ADMIN_API_KEY` to `backend/.env` (one was generated into the local `.env`).
