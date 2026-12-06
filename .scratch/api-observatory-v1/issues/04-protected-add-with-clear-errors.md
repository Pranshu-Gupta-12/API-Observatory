# 04 — Protected add with clear errors

Status: resolved
Blocked by: 03
Spec: ../spec.md

## What to build

- Backend: name is required; duplicate URLs return 409 both from the existing pre-check and when the database's uniqueness rule rejects a concurrent insert (translated, never a 500).
- Frontend: the add form shows any server error (400, 401, 409) inline and stays open so the input can be corrected. A newly added API shows "not checked yet" until its first check.

## Acceptance criteria

- [x] Backend tests: missing name → 400; duplicate URL → 409; two concurrent creates of the same URL → one success, one 409.
- [x] Frontend tests: 400 and 409 messages appear inline, form stays open; new API card shows "not checked yet".

## User stories covered

12, 18, 19, 24, 26

## Comments

**Resolved.** Backend: name was already required (400). `createService` in `backend/src/services/service.service.js` now turns Postgres's unique-violation error (`23505`) into the same 409 as the existing pre-check, so two racing creates give one 201 and one 409, never a 500. 4 new backend tests: missing and blank name, duplicate URL, and two concurrent creates. The concurrent test holds a table lock so both requests pass the pre-check before either inserts; without it the race never happened and the test passed for the wrong reason. It failed with a 500 before the fix.

Frontend: `AddApiModal` waits for the add to finish. A server error (400, 409, or 401 after a cancelled key prompt) shows inline in the form, the input is kept, and the form closes only on success. `runAdminAction` in `App.jsx` now returns a promise that settles once the action is done. While it asks for the key it stays pending, so the form stays open behind the key prompt. A rejected key's message now shows inside the key prompt (`AdminKeyDialog` `error` prop). A delete error still shows in the page's alert banner. A card with no checks reads "Not checked yet" and hides the empty latency and time columns. 3 new App tests (409 then correct and close, 400, rejected key then cancel). All three fail when the form goes back to closing on submit.

Checked by hand on a fresh backend on port 3001 with a throwaway key: missing name gives 400, a concurrent pair gives 201 and 409, a duplicate gives 409. In the browser: a wrong key shows its error in the prompt; with the right key the duplicate shows inline; fixing the URL closes the form and the new card says "Not checked yet". Test rows were deleted afterwards. Port 3000 still runs an older backend process started outside this session, so it needs a restart (`npm start` in `backend/`) to pick up this change.

Follow-up, also done: the details panel showed "DOWN", "0ms" and an empty chart for an API with no checks. It now shows "Not checked yet", "—" and "Results appear here after the first check." 1 new App test (failed before the fix), and checked in the browser.
