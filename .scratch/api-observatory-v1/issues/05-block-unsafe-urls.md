# 05 — Block unsafe URLs

Status: ready-for-agent
Blocked by: 04
Spec: ../spec.md

## What to build

Create-time URL validation in the backend (prevents SSRF):

- URL must parse and use `http` or `https`.
- The host must not be, or resolve via DNS to, a private, loopback, link-local, unique-local, multicast, unspecified or otherwise reserved address, for IPv4 and IPv6, including IPv4-mapped IPv6.
- Rejections return 400 with a specific message, shown inline by the form from ticket 04.

## Acceptance criteria

- [ ] Backend tests: `ftp://`, `file://` rejected; literal `127.0.0.1`, `10.x`, `192.168.x`, `169.254.x`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:127.0.0.1` rejected; `localhost` rejected via resolution; a normal public URL accepted.
- [ ] Each rejection has a distinct, readable message.

## User stories covered

20, 21, 22
