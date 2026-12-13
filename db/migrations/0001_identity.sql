-- 0001_identity: workspaces, memberships, projects and the default-deny
-- authorization helpers every later migration builds on.
--
-- Conventions (see docs/architecture.md, "Data model conventions"):
--   * Every workspace-scoped table carries workspace_id.
--   * Parents expose unique (id, workspace_id); children reference that pair so
--     a row can never point at a record in another workspace.
--   * RLS is enabled on every table. No policy means no access.
--   * Privileges are granted explicitly to `authenticated`; nothing to PUBLIC.

create schema if not exists app;

revoke all on schema public from public;
revoke all on schema app from public;
grant usage on schema public to authenticated;
grant usage on schema app to authenticated;

-- Functions are executable by PUBLIC by default; turn that off for anything
-- this migration owner creates from now on.
alter default privileges revoke execute on functions from public;

create type public.workspace_role as enum ('owner', 'admin', 'pi', 'member', 'guest');
create type public.membership_status as enum ('active', 'suspended');
create type public.project_role as enum ('lead', 'editor', 'reviewer', 'viewer');
create type public.project_visibility as enum ('workspace', 'restricted');
create type public.project_status as enum (
  'planned', 'active', 'blocked', 'awaiting_review', 'accepted', 'archived'
);

create function app.touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (length(display_name) between 1 and 120),
  -- Descriptive only (e.g. "PhD student"). Never used for authorization.
  career_stage text check (career_stage is null or length(career_stage) <= 60),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null check (length(name) between 1 and 160),
  description text not null default '',
  discipline text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.workspace_role not null,
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_memberships_user_idx on public.workspace_memberships (user_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null check (length(name) between 1 and 200),
  summary text not null default '',
  -- 'workspace': visible to full members of the workspace.
  -- 'restricted': visible to project members only, whatever their workspace role.
  visibility public.project_visibility not null default 'workspace',
  status public.project_status not null default 'planned',
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug),
  unique (id, workspace_id)
);

create table public.project_memberships (
  project_id uuid not null,
  workspace_id uuid not null,
  user_id uuid not null,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id),
  -- The project and the member must belong to the same workspace.
  foreign key (project_id, workspace_id)
    references public.projects (id, workspace_id) on delete cascade,
  foreign key (workspace_id, user_id)
    references public.workspace_memberships (workspace_id, user_id) on delete cascade
);

create index project_memberships_user_idx on public.project_memberships (user_id);

-- Security-relevant events only. Learning activity is deliberately not logged
-- here (see docs/policies/privacy-and-fair-use.md).
create table public.audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action ~ '^[a-z][a-z0-9_.]{2,80}$'),
  target_type text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb
);

create index audit_events_workspace_idx on public.audit_events (workspace_id, occurred_at desc);

create trigger profiles_touch before update on public.profiles
  for each row execute function app.touch_updated_at();
create trigger workspaces_touch before update on public.workspaces
  for each row execute function app.touch_updated_at();
create trigger workspace_memberships_touch before update on public.workspace_memberships
  for each row execute function app.touch_updated_at();
create trigger projects_touch before update on public.projects
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Authorization helpers
--
-- SECURITY DEFINER so that policies can consult membership tables without
-- recursing into those tables' own policies. Each helper only ever answers a
-- question about the calling identity (auth.uid()).
-- ---------------------------------------------------------------------------

create function app.current_workspace_role(ws uuid) returns public.workspace_role
language sql stable security definer set search_path = ''
as $$
  select m.role
  from public.workspace_memberships m
  where m.workspace_id = ws
    and m.user_id = auth.uid()
    and m.status = 'active'
$$;

create function app.is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select app.current_workspace_role(ws) is not null
$$;

-- "Full" members are everyone except guests.
create function app.is_full_member(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(app.current_workspace_role(ws) in ('owner', 'admin', 'pi', 'member'), false)
$$;

create function app.is_project_member(proj uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.project_memberships pm
    join public.workspace_memberships m
      on m.workspace_id = pm.workspace_id and m.user_id = pm.user_id
    where pm.project_id = proj
      and pm.user_id = auth.uid()
      and m.status = 'active'
  )
$$;

-- True when the caller and `other` are both active in at least one workspace
-- in which the caller is a full member. Guests do not get a member directory.
create function app.shares_workspace_with(other uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_memberships me
    join public.workspace_memberships them on them.workspace_id = me.workspace_id
    where me.user_id = auth.uid()
      and me.status = 'active'
      and me.role <> 'guest'
      and them.user_id = other
      and them.status = 'active'
  )
$$;

grant execute on function
  app.current_workspace_role(uuid),
  app.is_workspace_member(uuid),
  app.is_full_member(uuid),
  app.is_project_member(uuid),
  app.shares_workspace_with(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.projects enable row level security;
alter table public.project_memberships enable row level security;
alter table public.audit_events enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or app.shares_workspace_with(id));

create policy workspaces_select on public.workspaces
  for select to authenticated
  using (app.is_workspace_member(id));

-- A user always sees their own memberships; the member list of a workspace is
-- visible to its full members only.
create policy workspace_memberships_select on public.workspace_memberships
  for select to authenticated
  using (
    (user_id = auth.uid() and status = 'active')
    or app.is_full_member(workspace_id)
  );

-- Workspace role alone never opens a restricted project (PI and admin included).
create policy projects_select on public.projects
  for select to authenticated
  using (
    app.is_project_member(id)
    or (visibility = 'workspace' and app.is_full_member(workspace_id))
  );

create policy project_memberships_select on public.project_memberships
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.projects p where p.id = project_memberships.project_id)
  );

-- Workspace owners and admins can read the security log of their workspace.
create policy audit_events_select on public.audit_events
  for select to authenticated
  using (
    workspace_id is not null
    and coalesce(app.current_workspace_role(workspace_id) in ('owner', 'admin'), false)
  );

grant select on
  public.profiles,
  public.workspaces,
  public.workspace_memberships,
  public.projects,
  public.project_memberships,
  public.audit_events
to authenticated;

-- The credential role (local auth only) records sign-in events and nothing else.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'atlas_auth') then
    grant usage on schema public to atlas_auth;
    grant insert on public.audit_events to atlas_auth;
    create policy audit_events_auth_insert on public.audit_events
      for insert to atlas_auth
      with check (action like 'auth.%' and workspace_id is null);
  end if;
end
$$;
