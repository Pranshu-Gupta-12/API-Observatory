# 07 — Redirect warning when adding

Status: resolved
Blocked by: 04 (only to avoid editing the create flow at the same time)
Spec: ../spec.md

## What to build

- Backend: on create, optionally check whether the URL redirects (one request, redirects not followed) and include that in the response. Registration still succeeds.
- Frontend: the add form shows a warning suggesting the final URL instead, because the monitor does not follow redirects.

## Acceptance criteria

- [x] Backend test: a URL answering 301/302 returns success plus a redirect flag/target; a non-redirecting URL has no flag. Network failure during the probe does not block registration.
- [x] Frontend test: the redirect warning appears after a successful add that reports a redirect.

## User stories covered

25

## Comments

**Resolved.** After a successful insert, `createService` makes one GET to the new URL without following redirects (`requestWithoutRedirects` in `backend/src/utils/httpClient.js`, 3 s timeout, body discarded). If the answer is 3xx with a `Location`, the create response's `data` gets `redirectsTo` with the full target URL (a relative `Location` is resolved against the URL). Any other answer, or any failure (network error, timeout, bad `Location`), leaves the flag off and the API is still added with 201.

Why after the insert: the probe is the only slow step. Running it after the validator, duplicate check, limit check and insert means a refused create never makes an outgoing request. It also keeps the gap between the limit count and the insert as short as before, and it can never block or undo registration.

SSRF: the probe only calls the URL that already passed ticket 05's check, and it never follows the redirect. Its connection uses a guarded DNS lookup (`lookupSafeAddresses` in `urlSafety.js`) that refuses to connect if the host now resolves to an unsafe address, so a DNS answer that changed since validation can't reach an internal address. A redirect target is only suggested if it passes the same check as a create, so the form never suggests e.g. `http://169.254.169.254/…`, `127.0.0.1` or `file://`.

Frontend: when the add returns `redirectsTo`, the add form stays open with a warning (role="status") showing the final URL, explaining that the monitor won't follow the redirect and suggesting to delete this API and add the final URL. A "Done" button closes it. The API is already added and its card shows.

Tests: 8 new backend tests (301 reports target, 302 with relative `Location`, 200 and a non-3xx `Location` have no flag, network failure still adds, three unsafe targets not suggested). The probe is faked at the HTTP boundary (`jest.mock` of `requestWithoutRedirects` only; `pingUrl` stays real), so no test touches the network. 1 new App test. Each failed before its fix.

Checked by hand on a backend on port 3001: `http://github.com` returned `redirectsTo: "https://github.com/"`, `https://example.com` had no flag, and a direct call of the probe on `http://localhost:1/` was refused before connecting. In the browser, adding `http://github.com` showed the warning with the final URL, and Done closed the form. Test rows were deleted.

Not covered by automated tests: the guarded lookup itself (it needs real DNS). It was only checked by hand.
