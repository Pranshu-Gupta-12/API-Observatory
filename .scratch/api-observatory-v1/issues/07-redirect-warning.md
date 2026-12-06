# 07 — Redirect warning when adding

Status: ready-for-agent
Blocked by: 04 (only to avoid editing the create flow at the same time)
Spec: ../spec.md

## What to build

- Backend: on create, optionally check whether the URL redirects (one request, redirects not followed) and include that in the response. Registration still succeeds.
- Frontend: the add form shows a warning suggesting the final URL instead, because the monitor does not follow redirects.

## Acceptance criteria

- [ ] Backend test: a URL answering 301/302 returns success plus a redirect flag/target; a non-redirecting URL has no flag. Network failure during the probe does not block registration.
- [ ] Frontend test: the redirect warning appears after a successful add that reports a redirect.

## User stories covered

25
