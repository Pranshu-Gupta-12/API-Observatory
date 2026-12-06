# 10 — Daily 30-day cleanup

Status: ready-for-agent
Blocked by: 09
Spec: ../spec.md

## What to build

A second, daily Cron Trigger on the Worker calls a retention function that, through the same database adapter, deletes logs older than the retention period (30 days, configurable).

## Acceptance criteria

- [ ] Worker test: logs older than 30 days are deleted, newer ones are kept.
- [ ] The scheduled handler routes each Cron Trigger to the right function.

## User stories covered

38
