# 03 — Admin key + delete an API

Status: ready-for-agent
Blocked by: 01, 02
Spec: ../spec.md

## What to build

- Backend: a delete endpoint for a monitored API. Deleting removes its history (schema already cascades). Create and delete require the admin key in a request header, compared with `ADMIN_API_KEY`; missing or wrong key returns 401. List and logs stay public.
- Frontend: a delete action on each API with an "Are you sure?" confirmation. The first add or delete prompts for the admin key and stores it in localStorage; the client module sends it as the header. A 401 clears the stored key and asks again.
- The "Add API" button stays visible to visitors (it is protected, not hidden).

## Acceptance criteria

- [ ] Backend tests: delete with missing / wrong / correct key (401, 401, success); deleted API's logs are gone; create without a key returns 401.
- [ ] Frontend tests: delete asks for confirmation; key is asked once and remembered; a 401 clears the key.
- [ ] `ADMIN_API_KEY` documented in the backend env example.

## User stories covered

9, 13, 14, 15, 16, 17
