# 0011. Private demo through a quick tunnel

Status: Accepted
Date: 2026-12-13

## Context

The maintainer wants to show the app to a few people before any hosting is
chosen. He has a Cloudflare account and no domain in it. The app has only run
on a developer machine, and its data must stay synthetic (ADR 0001, data
handling policy). Cloudflare does not host PostgreSQL, which the access model
depends on (ADR 0002, 0004).

## Decision

1. **A demo is shown from the maintainer's computer through a Cloudflare quick
   tunnel.** No code is deployed, no database is moved and no account is
   created. Steps are in `docs/deploy/private-demo.md`.
2. **Privacy rests on sign-in with the locally generated demo password**, not
   on Cloudflare Access, which needs a domain.
3. **`npm run start:private`** runs the production server bound to
   `127.0.0.1`, so only the tunnel reaches it.
4. **Session cookies are marked Secure when the request arrived over https**
   according to `X-Forwarded-Proto`, in addition to the configured origin. A
   quick tunnel's address is not known before it starts, so the origin cannot
   be configured in advance.
5. **The same-origin rule is unchanged**: a state-changing request is accepted
   when its origin equals the configured origin or the host the app was reached
   on.

## Consequences

- The demo exists only while the maintainer's computer runs it, and its address
  changes on every start.
- Anyone with the password can act as any demo person, including writing
  content. The seed restores the content.
- The app now reads `X-Forwarded-Proto`. A client that forges it can only make
  its own cookie stricter.
- The `cloudflared` steps were run once, by hand, on the maintainer's Windows
  machine (2026-12-13). No automated test covers them.
- Rate limiting of sign-in is still per e-mail address and per process.

## Alternatives considered

- **Cloudflare Workers with a hosted PostgreSQL**: a real deployment. It needs
  an adapter for Next.js, a database provider and account, a connection path
  from Workers, and a review of the auth shim against that provider. Too much
  to take on unverified, and a hosting choice the maintainer has not made.
- **Named tunnel with Cloudflare Access**: the better private demo. Blocked on
  a domain.
- **Recording a video or screenshots**: no exposure at all, but people cannot
  try the roles themselves.
