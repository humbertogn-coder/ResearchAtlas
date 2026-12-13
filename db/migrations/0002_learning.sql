-- 0002_learning: knowledge entities, typed relationships, lessons, learning
-- paths and user-owned lesson progress.
--
-- The knowledge graph is a *view* over these structured records. Nodes are
-- rows in `entities`, edges are rows in `relationships`; a lesson "teaches" the
-- concept referenced by lessons.concept_id.

create type public.access_level as enum (
  'personal',      -- creator only
  'project',       -- members of project_id only
  'workspace',     -- full members of the workspace (not guests)
  'guest_shared'   -- every active member, including guests (explicitly shared)
);

create type public.entity_type as enum (
  'concept', 'method', 'software', 'material', 'scientific_question', 'hypothesis',
  'claim', 'publication', 'person', 'organization', 'project', 'run', 'artifact',
  'dataset', 'lesson', 'protocol', 'result', 'milestone', 'decision'
);

create type public.relation_type as enum (
  'requires', 'teaches', 'uses', 'studies', 'supports', 'challenges', 'reproduces',
  'cites', 'extends', 'derived_from', 'authored_by', 'contributed_to', 'generated_by',
  'belongs_to', 'supersedes', 'related_to'
);

create type public.review_status as enum ('draft', 'proposed', 'reviewed', 'superseded', 'rejected');
create type public.record_origin as enum ('curated', 'imported', 'ai_proposed', 'demo_seed');
create type public.progress_status as enum ('not_started', 'in_progress', 'completed');

-- Single read rule shared by every content table.
create function app.can_read(
  ws uuid,
  proj uuid,
  lvl public.access_level,
  creator uuid
) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when auth.uid() is null then false
    when app.current_workspace_role(ws) is null then false
    when lvl = 'personal' then creator is not null and creator = auth.uid()
    when lvl = 'project' then proj is not null and app.is_project_member(proj)
    when lvl = 'workspace' then app.is_full_member(ws)
    when lvl = 'guest_shared' then true
    else false
  end
$$;

grant execute on function app.can_read(uuid, uuid, public.access_level, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Entities and relationships
-- ---------------------------------------------------------------------------

create table public.entities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  type public.entity_type not null,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  title text not null check (length(title) between 1 and 200),
  summary text not null default '',
  tags text[] not null default '{}',
  access public.access_level not null default 'workspace',
  review_status public.review_status not null default 'draft',
  origin public.record_origin not null default 'curated',
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('english', title), 'A')
    || setweight(to_tsvector('english', summary), 'B')
  ) stored,
  unique (workspace_id, type, slug),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id),
  check (access <> 'project' or project_id is not null),
  check (access <> 'personal' or created_by is not null),
  check ((reviewed_by is null) = (reviewed_at is null))
);

create index entities_workspace_type_idx on public.entities (workspace_id, type);
create index entities_search_idx on public.entities using gin (search);

create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid,
  source_id uuid not null,
  target_id uuid not null,
  type public.relation_type not null,
  access public.access_level not null default 'workspace',
  review_status public.review_status not null default 'draft',
  origin public.record_origin not null default 'curated',
  -- Why the edge exists and where that is documented. For origin = 'ai_proposed'
  -- origin_detail must name the model, its version and the prompt version.
  rationale text not null default '',
  evidence_locator text,
  origin_detail jsonb,
  -- Scientific/event time, which may be unknown; distinct from created_at.
  valid_from date,
  valid_to date,
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, source_id, target_id, type),
  -- Both endpoints must live in the edge's own workspace.
  foreign key (source_id, workspace_id)
    references public.entities (id, workspace_id) on delete cascade,
  foreign key (target_id, workspace_id)
    references public.entities (id, workspace_id) on delete cascade,
  foreign key (project_id, workspace_id) references public.projects (id, workspace_id),
  check (source_id <> target_id),
  check (access <> 'project' or project_id is not null),
  check (access <> 'personal' or created_by is not null),
  check (origin <> 'ai_proposed' or origin_detail is not null),
  check ((reviewed_by is null) = (reviewed_at is null)),
  check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create index relationships_source_idx on public.relationships (workspace_id, source_id);
create index relationships_target_idx on public.relationships (workspace_id, target_id);

-- ---------------------------------------------------------------------------
-- Lessons
-- ---------------------------------------------------------------------------

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  title text not null check (length(title) between 1 and 200),
  summary text not null default '',
  concept_id uuid not null,
  level text not null check (level in ('introductory', 'intermediate', 'advanced')),
  estimated_minutes integer not null check (estimated_minutes between 1 and 600),
  -- Optional key of an interactive widget registered in the web app.
  widget_key text check (widget_key is null or widget_key ~ '^[a-z0-9-]{2,60}$'),
  access public.access_level not null default 'workspace',
  review_status public.review_status not null default 'draft',
  origin public.record_origin not null default 'curated',
  is_demo boolean not null default false,
  current_version integer not null default 1 check (current_version >= 1),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('english', title), 'A')
    || setweight(to_tsvector('english', summary), 'B')
  ) stored,
  unique (workspace_id, slug),
  unique (id, workspace_id),
  foreign key (concept_id, workspace_id) references public.entities (id, workspace_id),
  -- Lessons are workspace content in this release; project/personal lessons
  -- need their own review flow first.
  check (access in ('workspace', 'guest_shared'))
);

create index lessons_concept_idx on public.lessons (workspace_id, concept_id);
create index lessons_search_idx on public.lessons using gin (search);

create table public.lesson_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null,
  workspace_id uuid not null,
  version integer not null check (version >= 1),
  -- Structured body: learning objectives, concept, theory, code, example,
  -- assumptions and references. Validated by @research-atlas/domain.
  body jsonb not null,
  content_license text not null,
  source_note text not null default '',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (lesson_id, version),
  foreign key (lesson_id, workspace_id)
    references public.lessons (id, workspace_id) on delete cascade
);

-- Published versions are immutable; a correction is a new version.
create function app.reject_update() returns trigger
language plpgsql
as $$
begin
  raise exception '% rows are immutable; insert a new version instead', tg_table_name
    using errcode = 'restrict_violation';
end
$$;

create trigger lesson_versions_immutable before update on public.lesson_versions
  for each row execute function app.reject_update();

create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  title text not null check (length(title) between 1 and 200),
  description text not null default '',
  access public.access_level not null default 'workspace',
  review_status public.review_status not null default 'draft',
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug),
  unique (id, workspace_id),
  check (access in ('workspace', 'guest_shared'))
);

create table public.path_steps (
  path_id uuid not null,
  workspace_id uuid not null,
  lesson_id uuid not null,
  position integer not null check (position >= 1),
  note text not null default '',
  primary key (path_id, position),
  unique (path_id, lesson_id),
  foreign key (path_id, workspace_id)
    references public.learning_paths (id, workspace_id) on delete cascade,
  foreign key (lesson_id, workspace_id)
    references public.lessons (id, workspace_id) on delete cascade
);

-- Progress belongs to the learner. Nobody else can read it, whatever their role.
create table public.lesson_progress (
  lesson_id uuid not null,
  workspace_id uuid not null,
  user_id uuid not null,
  status public.progress_status not null,
  lesson_version integer not null check (lesson_version >= 1),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (lesson_id, user_id),
  foreign key (lesson_id, workspace_id)
    references public.lessons (id, workspace_id) on delete cascade,
  foreign key (workspace_id, user_id)
    references public.workspace_memberships (workspace_id, user_id) on delete cascade,
  check ((status = 'completed') = (completed_at is not null))
);

create index lesson_progress_user_idx on public.lesson_progress (user_id, workspace_id);

create trigger entities_touch before update on public.entities
  for each row execute function app.touch_updated_at();
create trigger relationships_touch before update on public.relationships
  for each row execute function app.touch_updated_at();
create trigger lessons_touch before update on public.lessons
  for each row execute function app.touch_updated_at();
create trigger learning_paths_touch before update on public.learning_paths
  for each row execute function app.touch_updated_at();
create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.entities enable row level security;
alter table public.relationships enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_versions enable row level security;
alter table public.learning_paths enable row level security;
alter table public.path_steps enable row level security;
alter table public.lesson_progress enable row level security;

create policy entities_select on public.entities
  for select to authenticated
  using (app.can_read(workspace_id, project_id, access, created_by));

-- An edge is visible only if the edge itself and both of its endpoints are.
-- The sub-selects run under the caller's own policies on `entities`.
create policy relationships_select on public.relationships
  for select to authenticated
  using (
    app.can_read(workspace_id, project_id, access, created_by)
    and exists (select 1 from public.entities s where s.id = relationships.source_id)
    and exists (select 1 from public.entities t where t.id = relationships.target_id)
  );

create policy lessons_select on public.lessons
  for select to authenticated
  using (app.can_read(workspace_id, null, access, created_by));

create policy lesson_versions_select on public.lesson_versions
  for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_versions.lesson_id));

create policy learning_paths_select on public.learning_paths
  for select to authenticated
  using (app.can_read(workspace_id, null, access, created_by));

create policy path_steps_select on public.path_steps
  for select to authenticated
  using (
    exists (select 1 from public.learning_paths p where p.id = path_steps.path_id)
    and exists (select 1 from public.lessons l where l.id = path_steps.lesson_id)
  );

create policy lesson_progress_select on public.lesson_progress
  for select to authenticated
  using (user_id = auth.uid());

-- A learner can only record progress for themselves, on a lesson they can read,
-- in the workspace that lesson belongs to.
create policy lesson_progress_insert on public.lesson_progress
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.lessons l
      where l.id = lesson_progress.lesson_id
        and l.workspace_id = lesson_progress.workspace_id
    )
  );

create policy lesson_progress_update on public.lesson_progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.lessons l
      where l.id = lesson_progress.lesson_id
        and l.workspace_id = lesson_progress.workspace_id
    )
  );

create policy lesson_progress_delete on public.lesson_progress
  for delete to authenticated
  using (user_id = auth.uid());

-- Content is read-only for application users in this release: authoring and
-- review arrive with their own policies. Only progress is writable.
grant select on
  public.entities,
  public.relationships,
  public.lessons,
  public.lesson_versions,
  public.learning_paths,
  public.path_steps
to authenticated;

grant select, insert, update, delete on public.lesson_progress to authenticated;
