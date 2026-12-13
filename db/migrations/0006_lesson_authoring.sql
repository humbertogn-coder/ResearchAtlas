-- 0006_lesson_authoring: curators create lessons and publish new versions.
--
-- A lesson version is immutable. Editing a lesson publishes the next version,
-- which starts as a draft; because citation checks belong to a version, its
-- citations start unchecked. Like every other write to curated content, this
-- goes through SECURITY DEFINER functions that check the caller, validate and
-- normalize the input, and write an audit event.
-- See docs/adr/0010-lesson-authoring.md.

-- Why a version was published (empty for the first one).
alter table public.lesson_versions
  add column change_note text not null default '' check (length(change_note) <= 500);

-- ---------------------------------------------------------------------------
-- Validation. Raises 22023 with a message that names the problem.
-- validate_lesson_body also returns the body rebuilt from the known fields
-- only, so nothing else (for example a self-declared "checked" flag on a
-- citation) can be stored.
-- ---------------------------------------------------------------------------

create function app.validate_lesson_body(p_body jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_key text;
  v_item jsonb;
  v_text text;
  v_ids text[] := '{}';
  v_references jsonb := '[]'::jsonb;
  v_lists jsonb := '{}'::jsonb;
begin
  if p_body is null or jsonb_typeof(p_body) <> 'object' then
    raise exception 'the lesson body must be an object' using errcode = '22023';
  end if;

  foreach v_key in array array['concept', 'theory', 'code', 'example'] loop
    if jsonb_typeof(p_body -> v_key) is distinct from 'string'
       or length(btrim(p_body ->> v_key)) not between 1 and 60000 then
      raise exception 'the % section must have between 1 and 60000 characters', v_key using errcode = '22023';
    end if;
  end loop;

  foreach v_key in array array['objectives', 'assumptions'] loop
    if jsonb_typeof(p_body -> v_key) is distinct from 'array' or jsonb_array_length(p_body -> v_key) > 12 then
      raise exception '% must be a list of at most 12 entries', v_key using errcode = '22023';
    end if;
    for v_item in select * from jsonb_array_elements(p_body -> v_key) loop
      if jsonb_typeof(v_item) <> 'string' or length(btrim(v_item #>> '{}')) not between 1 and 400 then
        raise exception 'each entry of % must have between 1 and 400 characters', v_key using errcode = '22023';
      end if;
    end loop;
    v_lists := v_lists || jsonb_build_object(
      v_key, (select coalesce(jsonb_agg(btrim(e #>> '{}')), '[]'::jsonb) from jsonb_array_elements(p_body -> v_key) e));
  end loop;
  if jsonb_array_length(p_body -> 'objectives') < 1 then
    raise exception 'a lesson needs at least one objective' using errcode = '22023';
  end if;

  if jsonb_typeof(p_body -> 'references') is distinct from 'array' or jsonb_array_length(p_body -> 'references') > 40 then
    raise exception 'references must be a list of at most 40 entries' using errcode = '22023';
  end if;
  for v_item in select * from jsonb_array_elements(p_body -> 'references') loop
    v_text := v_item ->> 'id';
    if jsonb_typeof(v_item) <> 'object' or v_text is null or v_text !~ '^[a-z0-9-]{2,80}$' then
      raise exception 'each reference needs an id of lowercase letters, digits and hyphens' using errcode = '22023';
    end if;
    if v_text = any(v_ids) then
      raise exception 'reference id "%" is used twice', v_text using errcode = '22023';
    end if;
    v_ids := v_ids || v_text;
    if length(btrim(coalesce(v_item ->> 'citation', ''))) not between 1 and 1000 then
      raise exception 'reference "%" needs a citation of 1 to 1000 characters', v_text using errcode = '22023';
    end if;
    if v_item ->> 'doi' is not null and v_item ->> 'doi' !~ '^10\.[0-9]{4,9}/\S+$' then
      raise exception 'reference "%" has a malformed DOI', v_text using errcode = '22023';
    end if;
    if v_item ->> 'url' is not null and (v_item ->> 'url' !~ '^https://[^\s]+$' or length(v_item ->> 'url') > 2000) then
      raise exception 'reference "%" needs an https link', v_text using errcode = '22023';
    end if;
    v_references := v_references || jsonb_build_array(jsonb_build_object(
      'id', v_text,
      'citation', btrim(v_item ->> 'citation'),
      'doi', v_item -> 'doi',
      'url', v_item -> 'url'
    ));
  end loop;

  return jsonb_build_object(
    'objectives', v_lists -> 'objectives',
    'assumptions', v_lists -> 'assumptions',
    'concept', btrim(p_body ->> 'concept'),
    'theory', btrim(p_body ->> 'theory'),
    'code', btrim(p_body ->> 'code'),
    'example', btrim(p_body ->> 'example'),
    'references', v_references
  );
end
$$;

create function app.validate_lesson_fields(
  p_title text,
  p_summary text,
  p_level text,
  p_minutes integer,
  p_widget text,
  p_access public.access_level,
  p_license text
) returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    raise exception 'title must have between 1 and 200 characters' using errcode = '22023';
  end if;
  if length(coalesce(p_summary, '')) > 1000 then
    raise exception 'summary must have at most 1000 characters' using errcode = '22023';
  end if;
  if p_level is null or p_level not in ('introductory', 'intermediate', 'advanced') then
    raise exception 'level must be introductory, intermediate or advanced' using errcode = '22023';
  end if;
  if p_minutes is null or p_minutes not between 1 and 600 then
    raise exception 'estimated time must be between 1 and 600 minutes' using errcode = '22023';
  end if;
  if p_widget is not null and p_widget !~ '^[a-z0-9-]{2,60}$' then
    raise exception 'the interactive example key is malformed' using errcode = '22023';
  end if;
  if p_access not in ('workspace', 'guest_shared') then
    raise exception 'a lesson is shared with the workspace or with guests' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_license, ''))) not between 1 and 300 then
    raise exception 'state the content license in 1 to 300 characters' using errcode = '22023';
  end if;
end
$$;

-- Error codes, as in 0005:
--   28000 -> 401   P0002 -> 404   42501 -> 403   22023 -> 400   RA409 -> 409

create function app.create_lesson(
  p_workspace uuid,
  p_concept uuid,
  p_title text,
  p_summary text,
  p_level text,
  p_minutes integer,
  p_widget text,
  p_access public.access_level,
  p_license text,
  p_body jsonb
) returns public.lessons
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_concept public.entities;
  v_body jsonb;
  v_base text;
  v_slug text;
  v_suffix integer := 1;
  v_demo boolean;
  v_row public.lessons;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not app.is_workspace_member(p_workspace) then
    raise exception 'workspace not found' using errcode = 'P0002';
  end if;
  select * into v_concept from public.entities e where e.id = p_concept and e.workspace_id = p_workspace;
  if not found or not coalesce(app.can_read(v_concept.workspace_id, v_concept.project_id, v_concept.access, v_concept.created_by), false) then
    raise exception 'concept not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(p_workspace) then
    raise exception 'only curators of this workspace can add lessons' using errcode = '42501';
  end if;
  if v_concept.type not in ('concept', 'method', 'software', 'material') or v_concept.access not in ('workspace', 'guest_shared') then
    raise exception 'a lesson teaches a concept of the learning map' using errcode = '22023';
  end if;
  perform app.validate_lesson_fields(v_title, p_summary, p_level, p_minutes, p_widget, p_access, p_license);
  -- A guest could not open a lesson whose concept is hidden from guests.
  if p_access = 'guest_shared' and v_concept.access <> 'guest_shared' then
    raise exception 'share the concept with guests before sharing its lesson with guests' using errcode = '22023';
  end if;
  v_body := app.validate_lesson_body(p_body);

  v_base := btrim(regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g'), '-');
  v_base := btrim(left(case when length(v_base) < 2 then 'lesson-' || v_base else v_base end, 60), '-');
  v_slug := v_base;
  while exists (select 1 from public.lessons l where l.workspace_id = p_workspace and l.slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base || '-' || v_suffix;
  end loop;

  select w.is_demo into v_demo from public.workspaces w where w.id = p_workspace;

  insert into public.lessons
    (workspace_id, slug, title, summary, concept_id, level, estimated_minutes, widget_key, access,
     review_status, origin, is_demo, current_version, created_by)
  values
    (p_workspace, v_slug, v_title, coalesce(p_summary, ''), p_concept, p_level, p_minutes, p_widget, p_access,
     'draft', 'curated', v_demo, 1, v_user)
  returning * into v_row;

  insert into public.lesson_versions (lesson_id, workspace_id, version, body, content_license, source_note, created_by)
  values (v_row.id, p_workspace, 1, v_body, btrim(p_license), 'Written in the app', v_user);

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (p_workspace, v_user, 'content.lesson_created', 'lesson', v_row.id::text, jsonb_build_object('title', v_title));

  return v_row;
end
$$;

create function app.publish_lesson_version(
  p_lesson uuid,
  p_expected_version integer,
  p_title text,
  p_summary text,
  p_level text,
  p_minutes integer,
  p_widget text,
  p_access public.access_level,
  p_license text,
  p_body jsonb,
  p_change_note text default ''
) returns public.lessons
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.lessons;
  v_current public.lesson_versions;
  v_title text := btrim(coalesce(p_title, ''));
  v_note text := btrim(coalesce(p_change_note, ''));
  v_body jsonb;
  v_row public.lessons;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.lessons l where l.id = p_lesson for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, null, v_old.access, v_old.created_by), false) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can edit lessons' using errcode = '42501';
  end if;
  perform app.validate_lesson_fields(v_title, p_summary, p_level, p_minutes, p_widget, p_access, p_license);
  if length(v_note) > 500 then
    raise exception 'the change note must have at most 500 characters' using errcode = '22023';
  end if;
  if p_access = 'guest_shared' and (select e.access from public.entities e where e.id = v_old.concept_id) <> 'guest_shared' then
    raise exception 'share the concept with guests before sharing its lesson with guests' using errcode = '22023';
  end if;
  v_body := app.validate_lesson_body(p_body);
  if p_expected_version is distinct from v_old.current_version then
    raise exception 'the lesson was changed by someone else (version % is current)', v_old.current_version using errcode = 'RA409';
  end if;

  select * into v_current from public.lesson_versions v where v.lesson_id = p_lesson and v.version = v_old.current_version;

  -- Publishing without changing anything is not a new version.
  if v_old.title = v_title and v_old.summary = coalesce(p_summary, '') and v_old.level = p_level
     and v_old.estimated_minutes = p_minutes and v_old.widget_key is not distinct from p_widget
     and v_old.access = p_access and v_current.content_license = btrim(p_license) and v_current.body = v_body then
    return v_old;
  end if;

  -- The new version has not been reviewed, and its citations have not been checked.
  update public.lessons
     set title = v_title, summary = coalesce(p_summary, ''), level = p_level, estimated_minutes = p_minutes,
         widget_key = p_widget, access = p_access, current_version = v_old.current_version + 1,
         review_status = 'draft', reviewed_by = null, reviewed_at = null, reviewed_version = null
   where id = p_lesson
  returning * into v_row;

  insert into public.lesson_versions (lesson_id, workspace_id, version, body, content_license, source_note, change_note, created_by)
  values (v_row.id, v_row.workspace_id, v_row.current_version, v_body, btrim(p_license), 'Written in the app', v_note, v_user);

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_row.workspace_id, v_user, 'content.lesson_version_published', 'lesson', v_row.id::text,
    jsonb_build_object('version', v_row.current_version, 'review_reset', v_old.review_status = 'reviewed')
  );
  return v_row;
end
$$;

create function app.delete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.lessons;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.lessons l where l.id = p_lesson for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, null, v_old.access, v_old.created_by), false) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can delete lessons' using errcode = '42501';
  end if;
  if v_old.review_status = 'reviewed' then
    raise exception 'reopen the review before deleting a reviewed lesson' using errcode = 'RA409';
  end if;
  if exists (select 1 from public.path_steps s where s.lesson_id = p_lesson) then
    raise exception 'the lesson is a step of a learning path' using errcode = 'RA409';
  end if;

  -- Versions, citation checks and learners' progress go with the lesson
  -- (foreign keys cascade). The audit event keeps what was removed.
  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_old.workspace_id, v_user, 'content.lesson_deleted', 'lesson', v_old.id::text,
    jsonb_build_object(
      'slug', v_old.slug, 'title', v_old.title, 'versions', v_old.current_version,
      'progress_records_removed', (select count(*) from public.lesson_progress p where p.lesson_id = p_lesson)
    )
  );
  delete from public.lessons where id = p_lesson;
end
$$;

revoke execute on function
  app.validate_lesson_body(jsonb),
  app.validate_lesson_fields(text, text, text, integer, text, public.access_level, text),
  app.create_lesson(uuid, uuid, text, text, text, integer, text, public.access_level, text, jsonb),
  app.publish_lesson_version(uuid, integer, text, text, text, integer, text, public.access_level, text, jsonb, text),
  app.delete_lesson(uuid)
from public;

grant execute on function
  app.create_lesson(uuid, uuid, text, text, text, integer, text, public.access_level, text, jsonb),
  app.publish_lesson_version(uuid, integer, text, text, text, integer, text, public.access_level, text, jsonb, text),
  app.delete_lesson(uuid)
to authenticated;
