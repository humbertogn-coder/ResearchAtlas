# 0003. Supabase-compatible row-level security with a local auth shim

Status: Accepted
Date: 2026-12-12

## Context

The specification asks for PostgreSQL with row-level security and
"Supabase-compatible Auth/Storage", working authentication from day one, local
mock services where appropriate, and no mandatory paid provider. Running the
full Supabase stack locally needs Docker and several containers, which is heavy
for the target environment and for CI. A pilot will eventually use a managed
identity provider or institutional single sign-on, which is not decided.

## Decision

**Policies follow the Supabase contract.** They are written for the role
`authenticated` and read the caller from `auth.uid()`, which takes the `sub`
claim of the transaction-local setting `request.jwt.claims`.

**A small shim supplies that contract on plain PostgreSQL.**
`db/bootstrap/0000_local_platform.sql` creates the `authenticated` role, an
`auth.users` table and `auth.uid()`. It is skipped when an `auth` schema
already exists.

**The web app presents the identity explicitly.** It connects as `atlas_app`,
a login role without privileges and without role inheritance. Each unit of
work is a transaction that runs `SET LOCAL ROLE authenticated` and sets
`request.jwt.claims`. Forgetting to do so yields "permission denied".

**Credentials are isolated.** Only the role `atlas_auth` can read
`auth.users`. The sign-in code path is the only user of that role. Passwords
are hashed with scrypt (N = 32768, r = 8, p = 1, 16-byte salt).

**Sessions are signed cookies.** HS256 JWT, eight hours, HttpOnly,
SameSite=Lax, Secure when the origin is HTTPS. State-changing requests must
carry a matching Origin header.

## Consequences

- Local development and CI need only PostgreSQL.
- The same policies should run on Supabase. This has not been tested yet and
  must be verified before relying on it.
- The shim is a development mechanism. It has no password reset, MFA, SSO or
  server-side session revocation, and it must not be used with real users.
  Replacing it means: use the platform's `auth.users`, verify the provider's
  JWT instead of our own, and drop `atlas_auth`.
- Scrypt hashes are not compatible with Supabase's bcrypt hashes; demo accounts
  are recreated by the seed, so nothing needs migrating.
- `SET LOCAL ROLE` could be undone by injected SQL (`RESET ROLE`). All queries
  are parameterized and the login role itself has no privileges, so a reset
  loses access instead of gaining it.

## Alternatives considered

- **Supabase local stack now**: closest to a possible production setup, but
  heavy, and it would make a provider choice before a pilot exists.
- **Auth.js or another auth library**: adds a dependency and its own session
  model while still needing the row-level-security bridge written here.
- **Authorization in application code only**: rejected. The specification
  requires enforcement in the database, and it is the layer every future
  module (workers, exports, search, AI retrieval) will share.
- **One database role per user**: does not scale and complicates pooling.
