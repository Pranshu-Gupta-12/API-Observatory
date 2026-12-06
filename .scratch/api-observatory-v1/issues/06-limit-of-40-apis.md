# 06 — Limit of 40 APIs

Status: resolved
Blocked by: 04
Spec: ../spec.md

## What to build

Creating a 41st monitored API returns a 4xx error explaining the limit of 40 (it keeps each Worker run within Cloudflare's free 50-request budget). The form shows the message inline.

## Acceptance criteria

- [x] Backend test: with 40 APIs, the next create is rejected with a message that mentions the limit; with 39, it succeeds.

## User stories covered

23

## Comments

**Resolved.** `createService` (`backend/src/services/service.service.js`) counts the monitored APIs before inserting and, at 40 or more, returns **409** "Limit reached: at most 40 APIs can be monitored. Delete one before adding another." 409 rather than 422 because the request itself is valid (a 422 says the body is wrong); it conflicts with the server's current state, and deleting an API makes the same request succeed. It also matches the duplicate-URL 409. A duplicate URL is still reported as a duplicate even at the limit, since that message is more specific.

2 new backend tests in `services.api.test.js` seed APIs through the API with `https://1.1.1.1/a1` … `/a40` (literal IPs, so no DNS): with 40 the next create gets 409 with a message containing "40" and the list stays at 40; with 39 the create succeeds. The first failed before the fix (201). The second passed at once, so I checked it by setting the cap to 39: both tests failed.

Frontend unchanged: the client passes any non-401 error message through, and the add form from ticket 04 shows it inline (its existing 409 App test covers this path). Checked by hand on a backend on port 3001 with a throwaway key: with 39 APIs the 40th was added; the 41st showed the limit message inside the form, which stayed open with the input kept. Test rows were deleted afterwards.

Out of scope: two creates racing at 39 can both pass the count and leave 41 APIs. Only the owner can add (admin key), so this needs two adds from the owner within milliseconds; one extra API eats into the headroom left for the Worker's database calls rather than breaking the 50-subrequest budget outright, and the next create is refused. Closing it would need a lock around count-and-insert (e.g. an advisory lock in a transaction), and the `waitForBlockedQueries` test pattern from ticket 04 would need to wait on that lock instead of the table. Worth revisiting only if adding becomes multi-user.
