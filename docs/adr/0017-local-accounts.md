# 0017. Local accounts for a local or private-demo database

Status: Accepted
Date: 2026-12-16

## Context

The only accounts were the six demo accounts created by `npm run db:seed`, all
on the reserved domain `atlas-demo.example` and sharing one generated password.
The maintainer asked to sign in to his own copy of the demo with his own
address and password. The app has no registration or invitations (a later
slice of phase 1), and the local sign-in is a development shim (ADR 0003).

Adding a row by hand to `auth.users` would work, but `db:reset` drops the whole
`auth` schema and `db:seed` recreates the demo workspaces with new ids, so the
account would disappear or lose its membership without warning. Writing the
account into the seed files would publish a real address in a public
repository.

## Decision

- **A local account** is any row of `auth.users` whose address is not on the
  demo domain. Local accounts live only in the database they were added to;
  nothing about them is written to the repository or to `.env`.
- **`npm run user:add`** (`scripts/user.mjs`) asks for the address, name,
  career stage, workspace and role, then for the password twice without echo.
  The password must be 12 to 200 characters and is stored only as a scrypt
  hash (the same format as the seed). It is never accepted as a command-line
  argument, never written to a file and never printed. Re-running the command
  for an existing address updates the name and membership and changes the
  password only when asked. Demo-domain addresses are refused. The command runs
  only against a local database (or with `ATLAS_ALLOW_REMOTE_DEMO=true`), only
  on the local sign-in shim, and never with `NODE_ENV=production`. Each change
  records an audit event `members.local_account_saved` without the hash.
- **`npm run user:list`** shows local accounts and their memberships, never
  hashes.
- **`db:seed` keeps local accounts.** It already deleted only demo-domain users;
  it now also records the local accounts' memberships in demo workspaces before
  deleting those workspaces and puts them back, by workspace slug, after
  recreating them. A membership whose workspace is no longer in the demo data
  is dropped and reported.
- **`db:reset` refuses to run while local accounts exist**, and says to use
  `db:migrate` plus `db:seed` instead, or to pass `--drop-local-accounts`.
- **Tests tolerate local accounts.** Database tests remove them inside their
  rolled-back transactions; the API and end-to-end tests that counted members
  now count the demo members.

## Consequences

- The maintainer can use the demo under his own name. His account is a real
  person's account in a database of synthetic content; the rule that no real
  research data enters the demo is unchanged.
- A local account's password is only as strong as its owner makes it. Behind a
  tunnel, the per-account and per-address limits on failed sign-ins (ADR 0012)
  still apply. Addresses of local accounts are not shown on the sign-in page.
- There is still no way to disable or delete a local account from a command or
  a screen; that, invitations and password reset belong with the real
  authentication provider of a pilot.

## Alternatives considered

- **Registration page.** Rejected for now: anyone reaching the tunnel address
  could create an account.
- **An environment variable with the maintainer's address and password, read by
  the seed.** Rejected: puts a real password in a plain-text file next to the
  code.
- **Keeping local accounts across `db:reset`.** Rejected: a reset is meant to
  return the database to a known state; refusing is clearer than a reset that
  quietly keeps some rows.
