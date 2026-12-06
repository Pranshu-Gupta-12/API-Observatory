# 13 — README rewrite + naming

Status: ready-for-agent
Blocked by: 12
Spec: ../spec.md

## What to build

- Name the project "API Observatory" in both READMEs and both package manifests.
- Rewrite the root README: live link, working quickstart on a fresh clone, architecture diagram (Vercel, Render, Neon, Cloudflare Worker), free-tier limits and how the design works around them, UP/DOWN definition, "checks every 15 minutes" (not real time), latency measured from Cloudflare, correct project structure, future improvements (the spec's out-of-scope list), CI badge. Link to the backend README for endpoints.
- Fix the backend README: port 3000, all endpoints including delete, admin-key header, the 40-API limit, the real testing setup.
- Prune `CLAUDE.md` gotchas that are no longer true.

## Acceptance criteria

- [ ] Every claim in both READMEs matches the code.
- [ ] Following the quickstart on a fresh clone runs the app.

## User stories covered

52, 53, 54, 55, 56, 57, 58, 59, 60, 61
