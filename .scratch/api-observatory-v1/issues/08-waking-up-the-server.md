# 08 — "Waking up the server" message

Status: ready-for-agent
Blocked by: 02
Spec: ../spec.md

## What to build

In the frontend client module: if a request fails or takes too long, show "Waking up the server (free hosting), this can take up to a minute" and retry with backoff (the root health endpoint can be used for detection) until the backend answers or about 90 seconds pass. Then show an error with a retry button.

## Acceptance criteria

- [ ] Frontend tests (MSW + fake timers): message appears when the backend is slow or unreachable and disappears once it answers; after the maximum wait an error and retry button show; clicking retry tries again.

## User stories covered

8, 11
