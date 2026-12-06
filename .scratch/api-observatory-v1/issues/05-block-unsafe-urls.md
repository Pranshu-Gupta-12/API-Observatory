# 05 — Block unsafe URLs

Status: resolved
Blocked by: 04
Spec: ../spec.md

## What to build

Create-time URL validation in the backend (prevents SSRF):

- URL must parse and use `http` or `https`.
- The host must not be, or resolve via DNS to, a private, loopback, link-local, unique-local, multicast, unspecified or otherwise reserved address, for IPv4 and IPv6, including IPv4-mapped IPv6.
- Rejections return 400 with a specific message, shown inline by the form from ticket 04.

## Acceptance criteria

- [x] Backend tests: `ftp://`, `file://` rejected; literal `127.0.0.1`, `10.x`, `192.168.x`, `169.254.x`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:127.0.0.1` rejected; `localhost` rejected via resolution; a normal public URL accepted.
- [x] Each rejection has a distinct, readable message.

## User stories covered

20, 21, 22

## Comments

**Resolved.** New module `backend/src/utils/urlSafety.js`, called from `validateCreateService`. It checks the scheme is `http`/`https`, then judges the host's IP with `ipaddr.js` (now a direct dependency). Only ordinary public (`unicast`) addresses pass. Loopback, private, unique-local, link-local, multicast and unspecified each get their own message; every other special range (e.g. `240.0.0.0/4`, `100.64.0.0/10`, broadcast, `2001:db8::/32`) gets "reserved address". IPv4-mapped IPv6 (`::ffff:127.0.0.1`) is judged by the IPv4 address inside it. A host name is resolved with `dns.lookup` (all addresses) and rejected if any answer is unsafe, e.g. "localhost resolves to loopback address ::1". A name that doesn't resolve gives 400 "URL host … could not be found".

23 new test cases in `services.api.test.js`, each written failing first (except `fe80::1` and the public-URL cases, which passed as soon as they were added). The `localhost` test uses the machine's real DNS and accepts either `127.0.0.1` or `::1`, since Windows answers `::1` first. The unknown-host test uses `.invalid`, which never resolves online or offline.

Public URL accepted: tested with literal public IPs (`https://1.1.1.1/` and `https://[2606:4700:4700::1111]/`), which skip DNS, so the suite still passes without internet. The older tests used `api.github.com`, `httpbin.org` and `example.com`, which now need a DNS lookup. They were switched to `1.1.1.1`, `8.8.8.8` and `9.9.9.9` (and the names to match) for the same reason. Nothing calls these addresses; the tests only create rows.

Frontend unchanged: the add form from ticket 04 already shows any 400 inline. Checked by hand on a backend on port 3001: `169.254.169.254` and `localhost` both showed their message in the form, which stayed open; no rows were added.

Not covered: the check runs only when an API is added. A host whose DNS answer changes later (DNS rebinding) is not re-checked when the monitor calls it.
