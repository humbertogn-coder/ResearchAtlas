-- 0005_content_authoring: curators create and edit concepts and the links
-- between them. Content tables stay read-only for application users: every
-- change goes through a SECURITY DEFINER function that checks the caller,
-- validates the input, keeps a version history and writes an audit event.
-- See docs/adr/0009-content-authoring.md.

-- Curating content is its own right, separate from reviewing it, so that a
-- workspace can ask for a second person to review what a curator wrote.
alter table public.workspace_memberships
  add column can_curate boolean not null default false,
  add constraint workspace_memberships_guest_cannot_curate check (not (role = 'guest' and can_curate));

create function app.can_curate(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_memberships m
    where m.workspace_id = ws
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role <> 'guest'
      and (m.role = 'pi' or m.can_curate)
  )
$$;

revoke execute on function app.can_curate(uuid) from public;
grant execute on function app.can_curate(uuid) to authenticated;

-- Optimistic concurrency: an edit names the version it was based on.
alter table public.entities
  add column version integer not null default 1 check (version >= 1);

-- Append-only snapshots of every version of an entity.
create table public.entity_versions (
  entity_id uuid not null,
  workspace_id uuid not null,
  version integer not null check (version >= 1),
  type public.entity_type not null,
  title text not null,
  summary text not null,
  tags text[] not null,
  access public.access_level not null,
  change_note text not null default '' check (length(change_note) <= 500),
  edited_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (entity_id, version),
  foreign key (entity_id, workspace_id)
    references public.entities (id, workspace_id) on delete cascade
);

create trigger entity_versions_immutable before update on public.entity_versions
  for each row execute function app.reject_update();

alter table public.entity_versions enable row level security;

-- The edit history is for full members who can read the entity itself.
create policy entity_versions_select on public.entity_versions
  for select to authenticated
  using (
    app.is_full_member(workspace_id)
    and exists (select 1 from public.entities e where e.id = entity_versions.entity_id)
  );

grant select on public.entity_versions to authenticated;

-- Version 1 is recorded whenever an entity is inserted, by the seed as well as
-- by app.create_concept(), so no entity exists without its history.
create function app.record_first_entity_version() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.entity_versions (entity_id, workspace_id, version, type, title, summary, tags, access, edited_by)
  values (new.id, new.workspace_id, new.version, new.type, new.title, new.summary, new.tags, new.access, new.created_by);
  return new;
end
$$;

create trigger entities_first_version after insert on public.entities
  for each row execute function app.record_first_entity_version();

insert into public.entity_versions (entity_id, workspace_id, version, type, title, summary, tags, access, edited_by, created_at)
select e.id, e.workspace_id, e.version, e.type, e.title, e.summary, e.tags, e.access, e.created_by, e.created_at
from public.entities e;

-- ---------------------------------------------------------------------------
-- Validation shared by create and update. Raises 22023 with a message that
-- says which field is wrong.
-- ---------------------------------------------------------------------------

create function app.validate_concept_input(
  p_type public.entity_type,
  p_title text,
  p_summary text,
  p_tags text[],
  p_access public.access_level
) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if p_type not in ('concept', 'method', 'software', 'material') then
    raise exception 'type must be concept, method, software or material' using errcode = '22023';
  end if;
  if p_access not in ('workspace', 'guest_shared') then
    raise exception 'a concept is shared with the workspace or with guests' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    raise exception 'title must have between 1 and 200 characters' using errcode = '22023';
  end if;
  if length(coalesce(p_summary, '')) > 1000 then
    raise exception 'summary must have at most 1000 characters' using errcode = '22023';
  end if;
  if coalesce(array_length(p_tags, 1), 0) > 8 then
    raise exception 'at most 8 topics are allowed' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(coalesce(p_tags, '{}')) t where t is null or t !~ '^[a-z0-9][a-z0-9-]{0,39}$') then
    raise exception 'topics use lowercase letters, digits and hyphens' using errcode = '22023';
  end if;
end
$$;

-- Error codes used by the functions below, and how the API answers:
--   28000  no identity                                   -> 401
--   P0002  workspace or record not readable by caller    -> 404
--   42501  caller is not a curator                        -> 403
--   22023  invalid input (message names the field)       -> 400
--   RA409  stale version, duplicate, or blocked delete   -> 409
--   RA422  the link would close a prerequisite loop      -> 400

create function app.create_concept(
  p_workspace uuid,
  p_type public.entity_type,
  p_title text,
  p_summary text,
  p_tags text[],
  p_access public.access_level
) returns public.entities
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_tags text[] := coalesce(p_tags, '{}');
  v_base text;
  v_slug text;
  v_suffix integer := 1;
  v_demo boolean;
  v_row public.entities;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not app.is_workspace_member(p_workspace) then
    raise exception 'workspace not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(p_workspace) then
    raise exception 'only curators of this workspace can add concepts' using errcode = '42501';
  end if;
  perform app.validate_concept_input(p_type, v_title, p_summary, v_tags, p_access);

  -- Slug from the title; a numeric suffix keeps it unique per workspace and type.
  v_base := btrim(regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g'), '-');
  v_base := left(case when length(v_base) < 2 then 'concept-' || v_base else v_base end, 60);
  v_base := btrim(v_base, '-');
  v_slug := v_base;
  while exists (
    select 1 from public.entities e where e.workspace_id = p_workspace and e.type = p_type and e.slug = v_slug
  ) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base || '-' || v_suffix;
  end loop;

  select w.is_demo into v_demo from public.workspaces w where w.id = p_workspace;

  insert into public.entities
    (workspace_id, type, slug, title, summary, tags, access, review_status, origin, is_demo, created_by)
  values
    (p_workspace, p_type, v_slug, v_title, coalesce(p_summary, ''), v_tags, p_access, 'draft', 'curated', v_demo, v_user)
  returning * into v_row;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (p_workspace, v_user, 'content.concept_created', 'entity', v_row.id::text, jsonb_build_object('title', v_title));

  return v_row;
end
$$;

create function app.update_concept(
  p_id uuid,
  p_expected_version integer,
  p_type public.entity_type,
  p_title text,
  p_summary text,
  p_tags text[],
  p_access public.access_level,
  p_change_note text default ''
) returns public.entities
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.entities;
  v_title text := btrim(coalesce(p_title, ''));
  v_tags text[] := coalesce(p_tags, '{}');
  v_note text := btrim(coalesce(p_change_note, ''));
  v_row public.entities;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_old from public.entities e where e.id = p_id for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, v_old.project_id, v_old.access, v_old.created_by), false) then
    raise exception 'concept not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can edit concepts' using errcode = '42501';
  end if;
  if v_old.type not in ('concept', 'method', 'software', 'material') or v_old.access not in ('workspace', 'guest_shared') then
    raise exception 'this record cannot be edited as a concept' using errcode = '22023';
  end if;
  perform app.validate_concept_input(p_type, v_title, p_summary, v_tags, p_access);
  if length(v_note) > 500 then
    raise exception 'the change note must have at most 500 characters' using errcode = '22023';
  end if;
  if p_expected_version is distinct from v_old.version then
    raise exception 'the concept was changed by someone else (version % is current)', v_old.version using errcode = 'RA409';
  end if;

  -- Saving without changing anything is not an edit.
  if v_old.type = p_type and v_old.title = v_title and v_old.summary = coalesce(p_summary, '')
     and v_old.tags = v_tags and v_old.access = p_access then
    return v_old;
  end if;

  if p_type <> v_old.type and exists (
    select 1 from public.entities e
    where e.workspace_id = v_old.workspace_id and e.type = p_type and e.slug = v_old.slug and e.id <> p_id
  ) then
    raise exception 'another record of that type already uses this identifier' using errcode = 'RA409';
  end if;

  -- An edited record has not been reviewed in its new form.
  update public.entities
     set type = p_type, title = v_title, summary = coalesce(p_summary, ''), tags = v_tags, access = p_access,
         version = v_old.version + 1, review_status = 'draft', reviewed_by = null, reviewed_at = null
   where id = p_id
  returning * into v_row;

  insert into public.entity_versions
    (entity_id, workspace_id, version, type, title, summary, tags, access, change_note, edited_by)
  values
    (v_row.id, v_row.workspace_id, v_row.version, v_row.type, v_row.title, v_row.summary, v_row.tags, v_row.access, v_note, v_user);

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_row.workspace_id, v_user, 'content.concept_updated', 'entity', v_row.id::text,
    jsonb_build_object('version', v_row.version, 'review_reset', v_old.review_status = 'reviewed')
  );

  return v_row;
end
$$;

create function app.delete_concept(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.entities;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.entities e where e.id = p_id for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, v_old.project_id, v_old.access, v_old.created_by), false) then
    raise exception 'concept not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can delete concepts' using errcode = '42501';
  end if;
  if v_old.type not in ('concept', 'method', 'software', 'material') then
    raise exception 'this record cannot be deleted as a concept' using errcode = '22023';
  end if;
  if exists (select 1 from public.lessons l where l.concept_id = p_id) then
    raise exception 'a lesson teaches this concept' using errcode = 'RA409';
  end if;
  if v_old.review_status = 'reviewed' then
    raise exception 'reopen the review before deleting a reviewed concept' using errcode = 'RA409';
  end if;

  -- Links and version history go with the concept (foreign keys cascade).
  -- The audit event keeps what was removed.
  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_old.workspace_id, v_user, 'content.concept_deleted', 'entity', v_old.id::text,
    jsonb_build_object(
      'type', v_old.type, 'slug', v_old.slug, 'title', v_old.title, 'summary', v_old.summary, 'version', v_old.version,
      'links_removed', (select count(*) from public.relationships r where r.source_id = p_id or r.target_id = p_id)
    )
  );
  delete from public.entities where id = p_id;
end
$$;

create function app.create_link(
  p_workspace uuid,
  p_source uuid,
  p_target uuid,
  p_type public.relation_type,
  p_rationale text,
  p_access public.access_level default 'workspace'
) returns public.relationships
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_rationale text := btrim(coalesce(p_rationale, ''));
  v_demo boolean;
  v_row public.relationships;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not app.is_workspace_member(p_workspace) then
    raise exception 'workspace not found' using errcode = 'P0002';
  end if;
  -- Both ends must be readable concepts of this workspace.
  if (
    select count(*) from public.entities e
    where e.id in (p_source, p_target) and e.workspace_id = p_workspace
      and app.can_read(e.workspace_id, e.project_id, e.access, e.created_by)
  ) <> 2 then
    raise exception 'concept not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(p_workspace) then
    raise exception 'only curators of this workspace can add links' using errcode = '42501';
  end if;
  if p_type not in ('requires', 'uses', 'related_to') then
    raise exception 'link type must be requires, uses or related_to' using errcode = '22023';
  end if;
  if p_access not in ('workspace', 'guest_shared') then
    raise exception 'a link is shared with the workspace or with guests' using errcode = '22023';
  end if;
  -- A typed link without a stated reason cannot be reviewed.
  if length(v_rationale) not between 1 and 500 then
    raise exception 'state the reason for the link in 1 to 500 characters' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.relationships r
    where r.workspace_id = p_workspace and r.source_id = p_source and r.target_id = p_target and r.type = p_type
  ) then
    raise exception 'this link already exists' using errcode = 'RA409';
  end if;

  -- "A requires B" must not be added when B already requires A, directly or through other concepts.
  if p_type = 'requires' and exists (
    with recursive chain (node) as (
      select p_target
      union
      select r.target_id from chain c
      join public.relationships r on r.source_id = c.node and r.type = 'requires' and r.workspace_id = p_workspace
    )
    select 1 from chain where node = p_source
  ) then
    raise exception 'this link would close a prerequisite loop' using errcode = 'RA422';
  end if;

  select w.is_demo into v_demo from public.workspaces w where w.id = p_workspace;

  insert into public.relationships
    (workspace_id, source_id, target_id, type, access, review_status, origin, rationale, is_demo, created_by)
  values
    (p_workspace, p_source, p_target, p_type, p_access, 'draft', 'curated', v_rationale, v_demo, v_user)
  returning * into v_row;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    p_workspace, v_user, 'content.link_created', 'relationship', v_row.id::text,
    jsonb_build_object('source', p_source, 'target', p_target, 'type', p_type)
  );
  return v_row;
end
$$;

create function app.delete_link(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.relationships;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.relationships r where r.id = p_id for update;
  if not found
     or not coalesce(app.can_read(v_old.workspace_id, v_old.project_id, v_old.access, v_old.created_by), false)
     or (
       select count(*) from public.entities e
       where e.id in (v_old.source_id, v_old.target_id)
         and app.can_read(e.workspace_id, e.project_id, e.access, e.created_by)
     ) <> 2 then
    raise exception 'link not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can remove links' using errcode = '42501';
  end if;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_old.workspace_id, v_user, 'content.link_deleted', 'relationship', v_old.id::text,
    jsonb_build_object(
      'source', v_old.source_id, 'target', v_old.target_id, 'type', v_old.type,
      'rationale', v_old.rationale, 'review_status', v_old.review_status
    )
  );
  delete from public.relationships where id = p_id;
end
$$;

revoke execute on function
  app.record_first_entity_version(),
  app.validate_concept_input(public.entity_type, text, text, text[], public.access_level),
  app.create_concept(uuid, public.entity_type, text, text, text[], public.access_level),
  app.update_concept(uuid, integer, public.entity_type, text, text, text[], public.access_level, text),
  app.delete_concept(uuid),
  app.create_link(uuid, uuid, uuid, public.relation_type, text, public.access_level),
  app.delete_link(uuid)
from public;

grant execute on function
  app.create_concept(uuid, public.entity_type, text, text, text[], public.access_level),
  app.update_concept(uuid, integer, public.entity_type, text, text, text[], public.access_level, text),
  app.delete_concept(uuid),
  app.create_link(uuid, uuid, uuid, public.relation_type, text, public.access_level),
  app.delete_link(uuid)
to authenticated;
