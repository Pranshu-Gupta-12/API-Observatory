# 08 — "Waking up the server" message

Status: resolved
Blocked by: 02
Spec: ../spec.md

## What to build

In the frontend client module: if a request fails or takes too long, show "Waking up the server (free hosting), this can take up to a minute" and retry with backoff (the root health endpoint can be used for detection) until the backend answers or about 90 seconds pass. Then show an error with a retry button.

## Acceptance criteria

- [x] Frontend tests (MSW + fake timers): message appears when the backend is slow or unreachable and disappears once it answers; after the maximum wait an error and retry button show; clicking retry tries again.

## User stories covered

8, 11

## Comments

**Resolved.** All waiting lives in `frontend/src/api/client.js`, so every request (list, logs, add, delete) gets it. If a request fails to connect, the client polls `GET /health` with backoff (1, 2, 4, 8, then every 15 s) and resends the request once health answers. If a request is just slow, it keeps waiting. Either way, after 5 s of waiting the App shows "Waking up the server (free hosting), this can take up to a minute." (`role="status"`), via the new `onServerWaking(listener)`. After 90 s in total the request fails with the usual "Could not reach the server…" error. When loading the dashboard fails that way, the error banner gets a **Retry** button that reloads it. A failed delete shows no Retry, since a reload would not redo the delete.

Timeouts race the request against a timer instead of using `AbortController`: jsdom's `AbortSignal` is rejected by Node's `fetch` in tests. A request still hanging at 90 s is abandoned, not cancelled. A resent add could in theory reach the server twice; the second gets the duplicate-URL 409, which shows in the form.

Tests (seam 3, MSW + fake timers): 3 new App tests: unreachable backend shows the message and hides it once it answers; slow backend (20 s) shows it after 5 s and hides it on the answer; after 90 s an error with Retry shows, and Retry loads the cards. The old "cannot be reached shows an error at once" test was replaced by the third, since that error now comes only after the wait. Each new test failed before its change (the slow one checked by disabling the 5 s timer). Frontend 14 tests, backend 56.

Checked by hand with Vite on 5175 and no backend on 3001: the message showed; after about 90 s the error and Retry showed; after starting the backend, Retry loaded the 5 APIs. Then with the backend stopped again and the page reloaded, the message showed, and starting the backend made it disappear and the cards load without a click.

Small leftover: while waking, the empty state "No APIs registered" shows under the message.
