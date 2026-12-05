# Spec: API Observatory v1 — free-tier production deployment

Status: ready-for-agent

## Problem Statement

API Observatory is a portfolio project meant to show recruiters and interviewers a working API monitoring product. Today it only runs on the developer's own machine: the frontend calls a hardcoded local backend address, the monitoring loop lives inside the Express process, and nothing is deployed. The README promises more than the code delivers ("real-time" monitoring, "manage" APIs without delete, a detailed testing strategy with empty test folders, a wrong port and a wrong folder diagram). The add form accepts any URL, including internal network addresses, and failures in the form are silent.

The developer has a budget of zero and cannot pay for hosting. Free hosting tiers impose hard limits: Render's free backend sleeps after 15 minutes without inbound traffic, Neon's free database has a limited monthly compute allowance (about 100 compute-hours), and Cloudflare's free Workers allow at most 50 outgoing requests and about 10 ms CPU per invocation. A naive deployment of the current design (a check every minute from inside the Express server) would stop monitoring whenever Render sleeps and exhaust the Neon allowance around mid-month.

## Solution

A live, always-on, zero-cost deployment whose design choices are deliberate and explainable in an interview:

- The dashboard is hosted on Vercel, the Express API on Render, and PostgreSQL on Neon, all on free tiers.
- Monitoring moves out of Express into a Cloudflare Worker triggered by a Cron Trigger every 15 minutes. The Worker reads the monitored APIs from Neon directly, checks them, and writes all results in one batch. Render only wakes when a visitor opens the site.
- Monitoring is safe against Cloudflare running the same scheduled invocation twice or retrying it: a run claims its time slot first, and log rows are unique per service and run.
- The public demo is read-only. Only the owner, holding an admin key, can add or delete monitored APIs.
- URL registration is hardened: only http/https, no private or internal addresses (also when a hostname resolves to one), no duplicates, at most 40 monitored APIs.
- Logs older than 30 days are deleted daily.
- The backend, Worker and frontend have automated tests, run by GitHub Actions on every push and pull request; the Worker is deployed automatically from `main`.
- The README is rewritten to describe exactly what the code does, including the free-tier limits and the reasons behind them.

## User Stories

### Visitors (recruiters, interviewers)

1. As a visitor, I want to open a public link to the live dashboard, so that I can see the project working without installing anything.
2. As a visitor, I want to see the total number of monitored APIs, how many are operational, and the average latency, so that I get an overview at a glance.
3. As a visitor, I want to see a card for each monitored API with its current status, so that I can spot problems quickly.
4. As a visitor, I want to open an API's details and see its recent check history, so that I can understand its behaviour over time.
5. As a visitor, I want to see a response-time chart for an API, so that I can see latency trends.
6. As a visitor, I want to see the 24-hour uptime percentage, last successful check and last failed check for an API, so that I can judge its reliability.
7. As a visitor, I want to page through an API's older logs, so that I can look further back in history.
8. As a visitor, when the backend is asleep, I want a clear "waking up the server (free hosting), this can take up to a minute" message that retries automatically, so that I don't think the site is broken and close the tab.
9. As a visitor, I want the "Add API" feature to be visible but protected, so that I can see the feature exists without being able to misuse it.
10. As a visitor, I want the dashboard to show when data was last checked, so that I understand checks run every 15 minutes rather than in real time.
11. As a visitor, I want errors from the backend to be shown as readable messages rather than a blank screen, so that the app feels finished.

### Owner (admin)

12. As the owner, I want to add an API to monitor by entering a name and URL, so that it starts being checked.
13. As the owner, I want to be asked for the admin key the first time I add or delete, and have the browser remember it, so that I don't retype it every time.
14. As the owner, I want a wrong or missing admin key to be rejected with a clear message, so that I know why the action failed.
15. As the owner, I want a forgotten or wrong stored key to be clearable, so that I can re-enter it.
16. As the owner, I want to delete a monitored API after an "Are you sure?" confirmation, so that I can remove APIs I no longer care about without accidental deletion.
17. As the owner, I want deleting an API to also remove its check history, so that no orphaned data remains.
18. As the owner, I want adding a URL that is already monitored to show "this URL is already monitored", so that I don't create duplicates.
19. As the owner, I want two simultaneous adds of the same URL to result in one success and one clear duplicate error (not a server error), so that the system stays consistent under races.
20. As the owner, I want URLs with schemes other than http and https to be rejected, so that the monitor only checks web endpoints.
21. As the owner, I want URLs pointing to private, loopback, link-local or otherwise internal addresses to be rejected, so that the monitor cannot be used to probe internal networks (SSRF).
22. As the owner, I want hostnames that resolve to internal addresses to be rejected too, so that the protection cannot be bypassed with a DNS name.
23. As the owner, I want adding a 41st API to be rejected with a message explaining the limit of 40, so that the Worker stays within Cloudflare's free outgoing-request limit.
24. As the owner, I want the add form to show any validation error inline and stay open, so that I can correct the input.
25. As the owner, I want the add form to warn me when a URL redirects, so that I can register the final URL instead (redirects are not followed).
26. As the owner, I want a newly added API to show "not checked yet" until the next scheduled run, so that I understand why it has no data.

### Monitoring

27. As the owner, I want every monitored API checked every 15 minutes, so that history builds up without exceeding Neon's free compute allowance.
28. As the owner, I want checks to keep running even when no one visits the site, so that the history has no gaps caused by Render sleeping.
29. As the owner, I want an API counted as UP when it answers with a 2xx or 3xx status within 5 seconds, and DOWN otherwise, so that the status definition is simple and documented.
30. As the owner, I want a timeout or network error recorded as DOWN with a readable error message, so that I can see why a check failed.
31. As the owner, I want one failing or hanging API never to affect the checks of the others, so that a single bad endpoint doesn't corrupt a run.
32. As the owner, I want recorded latency to measure only the request itself, not time spent waiting for a free connection slot, so that latency numbers are accurate.
33. As the owner, I want redirects not to be followed, so that each check costs exactly one outgoing request and redirects cannot reach internal addresses.
34. As the owner, I want all results of a run saved together in one write, so that a run never saves half its results and uses only one database request.
35. As the owner, I want a duplicated or retried scheduled run not to check APIs twice or create duplicate log rows, so that history stays accurate.
36. As the owner, I want a run that crashed after claiming its time slot to be re-claimable after 10 minutes, so that a crash doesn't permanently block that cycle's retry.
37. As the owner, I want a run whose database write fails to report failure so that Cloudflare may retry it, so that transient database errors don't lose data.
38. As the owner, I want check results older than 30 days deleted once a day, so that the database stays within Neon's free storage.
39. As the owner, I want the Worker to use a database user that can only read monitored APIs and write logs and run claims, so that a leaked Worker secret has limited impact.
40. As the owner, I want the check interval and ping timeout to be configuration values, so that moving to paid hosting later means changing a setting, not code.

### Developer

41. As the developer, I want to run the whole stack locally without Cloudflare, by enabling a local-only cron in Express, so that local development stays simple.
42. As the developer, I want the local cron disabled by default and on Render, so that Express and the Worker never both check APIs.
43. As the developer, I want the frontend to read the backend address from a build-time setting, so that the same code works locally and on Vercel.
44. As the developer, I want database migrations to run every numbered migration in order and remember which have been applied, so that schema changes can be added safely.
45. As the developer, I want one command to run the backend tests against a disposable test database, so that I can verify changes quickly.
46. As the developer, I want one command to run the Worker's tests, so that monitoring logic is verified without deploying.
47. As the developer, I want one command to run the frontend tests, so that UI behaviour is verified without clicking through it.
48. As the developer, I want GitHub Actions to run all tests on every push and pull request, so that broken changes are caught before merging.
49. As the developer, I want the Worker deployed automatically when `main` changes, so that the live monitor always runs the latest code.
50. As the developer, I want to trigger a scheduled run locally on demand, so that I can check the real Worker before deploying.
51. As the developer, I want the date-formatting helpers in a clearly named utilities module instead of a "mock data" module, so that readers don't think the app shows fake data.
52. As the developer, I want the project named "API Observatory" consistently across READMEs and package metadata, so that the project has one identity.

### README readers

53. As a README reader, I want a quickstart that actually works on a fresh clone (database creation, environment file, migrations, start), so that I can run the project myself.
54. As a README reader, I want the root README to give an overview and link to the backend README for endpoint details, so that each document has one job.
55. As a README reader, I want an architecture diagram showing Vercel, Render, Neon and the Cloudflare Worker, so that I understand how the pieces fit together.
56. As a README reader, I want the free-tier constraints and how the design works around them explained, so that I see the reasoning behind the design.
57. As a README reader, I want the definition of UP and DOWN documented, so that I can interpret the dashboard.
58. As a README reader, I want the README to say checks run every 15 minutes rather than claiming "real time", so that the claims are honest.
59. As a README reader, I want a correct project-structure diagram, so that I can find my way around the code.
60. As a README reader, I want a "future improvements" list that includes the deferred ideas, so that I see where the project could go next.
61. As a README reader, I want a CI status badge, so that I can see the tests pass.

## Implementation Decisions

### Architecture and hosting

- Frontend on Vercel, Express API on Render (free), PostgreSQL on Neon (free), scheduled monitoring on a Cloudflare Worker (free). No paid services.
- The Express API no longer runs monitoring in production. Its existing cron scheduling remains for local development only, enabled by an explicit opt-in setting that defaults to off and stays off on Render.
- The existing unauthenticated health endpoint at the root path (not under `/api`) is kept and used by the frontend's wake-up detection.

### Monitoring Worker (new deployable)

- A new Worker project, separate from the backend, with two Cron Triggers: every 15 minutes for checks, daily for retention.
- The scheduled handler is a thin wrapper that calls one monitoring-cycle function. That function receives its dependencies explicitly: a database adapter, a fetch function, the run's scheduled time (taken from Cloudflare's controller), and a clock. It returns a summary of the run. The daily retention trigger calls a separate retention function through the same database adapter.
- The database adapter has three operations: (1) claim the run's time slot and return the list of monitored APIs, (2) save all results of a run in one statement, (3) delete logs older than the retention period. The SQL is the same for both implementations: production uses Neon's serverless driver over HTTP; tests use node-postgres against a local test database.
- Claim and list happen in a single query: insert the run's time slot into the run-claims table, ignoring a conflict; return the monitored APIs only if this run's insert succeeded. A claim older than 10 minutes with no logs written for that run may be taken over.
- The Worker reads monitored APIs directly from Neon, never through the Render API (which would wake Render).
- Checks use the runtime's fetch with a timeout signal of 5 seconds (configurable), redirects set to manual (not followed), and the response body discarded without reading it.
- The function limits itself to at most 6 checks in flight, matching Cloudflare's limit on connections waiting for response headers. Each check's latency timer starts when that check actually starts, not when it was queued.
- Classification is unchanged from today: 2xx or 3xx is UP; any other status, timeout or network error is DOWN with an error message ("Request timed out", "Received status code N", or the network error's message).
- Every check resolves to a result; a check never fails the run. If saving results fails, the run reports failure so Cloudflare may retry it; the per-run uniqueness rule keeps a retry from creating duplicates.
- Per-run request budget on the free plan: 1 request to claim and list, 1 per monitored API, 1 to save. With the 40-API cap this is at most 42 of the 50 allowed.
- The Worker connects with a dedicated Neon role that can only read monitored APIs, insert logs, and insert or update run claims and delete old logs. Credentials are a Worker secret.

### Schema changes (new migration)

- New run-claims table keyed by the run's scheduled time, with a claimed-at timestamp.
- New nullable run-time column on service logs, plus a uniqueness rule over (service, run time). Existing rows keep a null run time. The actual check time stays in the existing created-at column.
- The migration runner is changed to apply every numbered migration in order and record applied migrations in a migrations-tracking table, so each migration runs once.

### Express API changes

- New delete endpoint for a monitored API, protected by the admin key. Deleting removes its history (the schema already cascades).
- Creating and deleting require the admin key, sent in a request header and compared with the `ADMIN_API_KEY` setting. A missing or wrong key returns 401. Listing and reading logs stay public.
- Create validation: name required; URL must parse, use http or https, and must not be or resolve to a private, loopback, link-local, unique-local, multicast, unspecified or otherwise reserved address (IPv4 and IPv6, including IPv4-mapped IPv6). Rejections return 400 with a specific message.
- Duplicate URLs return 409, both from the existing pre-check and when the database's uniqueness rule rejects a concurrent insert (that error is translated, never surfaced as 500).
- Creating a 41st monitored API returns a 4xx error explaining the limit of 40.
- Optionally, create reports whether the URL redirects, so the form can warn; registration still succeeds.
- The logs-and-analytics endpoint keeps its current response shape.

### Frontend changes

- The backend base address comes from a build-time environment setting, defaulting to the local backend for development.
- All API calls go through one small client module, which also handles the admin-key header and the wake-up retry behaviour.
- Wake-up handling: if a request fails or takes too long, show the wake-up message and retry with backoff until the backend answers or a maximum wait (about 90 seconds) is reached, then show an error with a retry button.
- Add form: asks for the admin key when none is stored; shows server errors inline and stays open; shows the redirect warning when reported.
- Delete: available on each API, with a confirmation prompt; a 401 clears the stored key and asks again.
- Errors from any request are shown to the user, never only logged to the console.
- Date-formatting helpers move out of the "mock data" module into a utilities module; unused mock data is removed.

### Configuration

- Backend: database URL, port, ping timeout, check schedule (local cron only), local cron opt-in flag, admin key.
- Worker: database URL secret, ping timeout, retention days (30).
- Frontend: backend base address.

### CI/CD

- GitHub Actions workflow on push and pull request: backend tests (with a Postgres service container), Worker tests, frontend tests.
- On pushes to `main`, after tests pass, deploy the Worker using a Cloudflare API token stored as a GitHub secret. Render and Vercel deploy from `main` through their own integrations.
- The repository stays public so Actions minutes are free.

### Naming and documentation

- The project is called "API Observatory" in both READMEs and both package manifests.
- The root README is rewritten per the README user stories; the backend README remains the endpoint reference and is corrected (port, endpoints, auth header, limits).

## Testing Decisions

A good test exercises a module only through its public interface and asserts on externally visible behaviour (HTTP responses, rows in the database, what the user sees on screen), never on internal function calls or private state. Tests should keep passing through refactors that don't change behaviour.

There are three test seams, one per deployable:

1. **Express app over HTTP.** The app is already exported separately from the server start-up, which is the existing seam. Tests send real HTTP requests to it (supertest) against a real, disposable Postgres test database that is migrated before the suite and cleaned between tests. Tool: Jest. Covers: list, create, delete, admin key (missing, wrong, correct), URL validation (schemes, literal internal IPv4/IPv6 addresses, `localhost` resolving to loopback), duplicate URL 409 including two concurrent creates, the 40-API cap, the logs-and-analytics response including uptime and averages, the migration runner applying each migration once, and the local-cron flag defaulting to off.

2. **The Worker's monitoring-cycle function.** Tests call the function directly with a fake fetch and the node-postgres database adapter pointed at the same test database. Tool: Jest. Covers: UP for 2xx/3xx, DOWN for 4xx/5xx with message, timeout becomes DOWN "Request timed out", network error becomes DOWN, redirects not followed (fetch called with manual redirect, 3xx counted UP), never more than 6 in flight, latency excludes queue wait (fake clock), one failing check doesn't affect others, one save per run, a second run with the same scheduled time does no checks and writes nothing, a duplicate save writes no extra rows, a stale claim can be taken over, a save failure makes the run fail, retention deletes only logs older than 30 days.

3. **The frontend App rendered in a simulated browser.** Tests render the whole App and fake the backend at the network level, so the real client module and components run unchanged. Tools: Vitest (matches Vite), React Testing Library, and a network-level request mock (MSW). Covers: dashboard totals and cards from fake data, opening details shows logs and analytics, wake-up message appears when the backend is slow or unreachable and disappears once it answers, add flow asks for the key once and remembers it, inline display of 400/409 errors with the form staying open, redirect warning, delete with confirmation, 401 clears the stored key, errors shown to the user.

Not automated: the real Cloudflare runtime and its CPU limit (checked by triggering a scheduled run locally with the Worker dev tool, and by watching the CPU time in the Cloudflare dashboard after the first deploy), and the real hosting integrations.

Prior art: none in the codebase yet (the test folders are empty). The backend README's "Testing Strategy" section describes the intended approach for the backend and is consistent with seam 1. The existing separation of the monitoring cycle from its cron schedule is the model for seam 2.

## Out of Scope

- Moving the whole Express API onto Cloudflare Workers (a possible v2).
- A SLOW or DEGRADED state, and requiring several consecutive failures before DOWN.
- Pausing monitoring for an API without deleting it.
- Editing a monitored API's name or URL.
- Monitoring more than 40 APIs (e.g. checking groups in alternating runs).
- Per-API settings such as HTTP method, expected status or custom timeout.
- User accounts, multi-tenancy, alerts (email, Slack, Discord), live push updates (WebSockets), Docker, Kubernetes, Prometheus/Grafana. These stay in the README's future improvements.
- Downsampling old data into hourly averages.
- Any paid hosting or service.

## Further Notes

- Free-tier figures come from current official docs checked during planning: Cloudflare Workers free plan allows 50 subrequests and 10 ms CPU per invocation, 6 connections waiting for headers at once, 5 Cron Triggers per account, 15 minutes of wall time per scheduled invocation; redirect hops count as subrequests. Neon's free plan lists about 100 compute-hours per month with scale-to-zero after 5 minutes idle (older Neon pages give different numbers). Render's free web services sleep after 15 minutes without inbound traffic and share 750 instance hours per month.
- Cloudflare has publicly acknowledged Cron Triggers that ran late, were skipped, or ran more than once; this is why run claims and per-run uniqueness exist.
- The 10 ms CPU limit is the main unverified risk. If a run exceeds it, options are reducing per-check work further or lowering the API cap.
- Latency is measured from Cloudflare's network instead of Render's region, so numbers will differ from earlier local runs. The README should say so.
- Neon compute estimate at a 15-minute interval: the database wakes 96 times a day for about 5 minutes each, roughly 60 compute-hours a month, leaving room for dashboard visits.
