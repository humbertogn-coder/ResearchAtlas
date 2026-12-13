# 0002. Plain SQL migrations as the single schema source

Status: Accepted
Date: 2026-12-12

## Context

Authorization lives in the database (row-level security, composite foreign
keys, security-definer helpers). Those must be reviewed as SQL. The
specification requires a single migration strategy and compatibility with
Supabase, whose migrations are also plain SQL files.

## Decision

- `db/migrations/NNNN_name.sql` is the only definition of the schema. There is
  no ORM and no generated schema.
- `scripts/db.mjs` applies files in name order, each in a transaction, and
  records name and SHA-256 checksum in `atlas_meta.schema_migrations`.
- An applied migration is never edited. The runner refuses to continue if the
  checksum of an applied file has changed.
- Line endings are normalized before hashing and `.gitattributes` enforces LF,
  so Windows checkouts produce the same checksums.
- The web app issues hand-written, parameterized SQL through `pg`.
- `db/bootstrap` is not a migration. It provides the part of the Supabase
  platform the migrations assume and is applied only where that is missing.
- Seed data is separate (`db/seed`), synthetic and idempotent. Seed and reset
  refuse to run in production, on non-local hosts, or over non-demo data.

## Consequences

- Policies are readable in one place and testable with plain SQL.
- No migration generator and no query builder: more SQL is written by hand,
  and TypeScript row types are declared manually next to each query.
- Down-migrations are not supported; a mistake is corrected by a new migration.
  Local development uses `npm run db:reset`.

## Alternatives considered

- **Prisma or Drizzle**: good ergonomics, but row-level security, composite
  constraints and security-definer functions end up in raw SQL anyway, giving
  two sources of truth.
- **Supabase CLI migrations**: the same file format, but requires Docker and
  the CLI for every contributor. The files here can be moved under
  `supabase/migrations` unchanged if the project adopts the CLI.
