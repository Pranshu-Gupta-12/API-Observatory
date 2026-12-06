# 04 — Protected add with clear errors

Status: ready-for-agent
Blocked by: 03
Spec: ../spec.md

## What to build

- Backend: name is required; duplicate URLs return 409 both from the existing pre-check and when the database's uniqueness rule rejects a concurrent insert (translated, never a 500).
- Frontend: the add form shows any server error (400, 401, 409) inline and stays open so the input can be corrected. A newly added API shows "not checked yet" until its first check.

## Acceptance criteria

- [ ] Backend tests: missing name → 400; duplicate URL → 409; two concurrent creates of the same URL → one success, one 409.
- [ ] Frontend tests: 400 and 409 messages appear inline, form stays open; new API card shows "not checked yet".

## User stories covered

12, 18, 19, 24, 26
