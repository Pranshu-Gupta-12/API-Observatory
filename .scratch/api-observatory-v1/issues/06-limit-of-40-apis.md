# 06 — Limit of 40 APIs

Status: ready-for-agent
Blocked by: 04
Spec: ../spec.md

## What to build

Creating a 41st monitored API returns a 4xx error explaining the limit of 40 (it keeps each Worker run within Cloudflare's free 50-request budget). The form shows the message inline.

## Acceptance criteria

- [ ] Backend test: with 40 APIs, the next create is rejected with a message that mentions the limit; with 39, it succeeds.

## User stories covered

23
