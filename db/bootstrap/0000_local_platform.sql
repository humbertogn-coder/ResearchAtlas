-- ResearchAtlas local / self-hosted platform shim.
--
-- This file is NOT a migration. It provides the small part of the Supabase
-- platform that the canonical migrations in db/migrations rely on:
--   * the `authenticated` database role,
--   * the `auth` schema with `auth.users` and `auth.uid()`.
--
-- scripts/db.mjs applies it only when the target database does not already
-- provide an `auth` schema (i.e. plain PostgreSQL). On a Supabase project the
-- platform owns these objects and this file must be skipped.
-- See docs/adr/0003-auth-and-rls-context.md.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  -- Credential verification role. Only this role may read password hashes.
  if not exists (select 1 from pg_roles where rolname = 'atlas_auth') then
    create role atlas_auth nologin;
  end if;
end
$$;

create extension if not exists pgcrypto;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) <= 254),
  encrypted_password text not null,
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table auth.users is
  'Local stand-in for Supabase auth.users. Password hashes use scrypt (see apps/web/src/server/auth/password.ts).';

-- Same contract as Supabase/PostgREST: the request identity is carried in the
-- transaction-local setting `request.jwt.claims`.
create function auth.uid() returns uuid
language sql stable
as $$
  select nullif(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    ''
  )::uuid
$$;

revoke all on schema auth from public;
revoke all on all tables in schema auth from public;
revoke execute on function auth.uid() from public;

grant usage on schema auth to authenticated, atlas_auth;
grant execute on function auth.uid() to authenticated;
grant select on auth.users to atlas_auth;
