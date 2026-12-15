-- 0008_learning_path_authoring: editing learning paths from the app.
--
-- A learning path is an ordered list of lessons with a note per step. Like
-- the rest of the curated content it is read-only for application users and
-- changes only through the functions below (same shape as 0005 and 0006).
--
-- A path is saved as a whole: its title, description, sharing and the full
-- ordered list of steps. That keeps the order consistent and makes concurrent
-- edits easy to detect with a version number.

alter table public.learning_paths
  add column version integer not null default 1 check (version >= 1);

-- Validates the fields and the steps of a path and returns the steps as rows.
create function app.validate_learning_path(
  p_workspace uuid,
  p_title text,
  p_description text,
  p_access public.access_level,
  p_steps jsonb
) returns table (step_position integer, lesson_id uuid, note text)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_step jsonb;
  v_index integer := 0;
  v_lesson public.lessons;
  v_lesson_id uuid;
  v_note text;
  v_seen uuid[] := '{}';
begin
  if length(btrim(coalesce(p_title, ''))) not between 3 and 200 then
    raise exception 'the title must have between 3 and 200 characters' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 1000 then
    raise exception 'the description must have at most 1000 characters' using errcode = '22023';
  end if;
  if p_access is null or p_access not in ('workspace', 'guest_shared') then
    raise exception 'a learning path is shared with the workspace or with guests' using errcode = '22023';
  end if;
  if p_steps is null or jsonb_typeof(p_steps) <> 'array' then
    raise exception 'the steps must be a list' using errcode = '22023';
  end if;
  if jsonb_array_length(p_steps) not between 1 and 30 then
    raise exception 'a learning path has between 1 and 30 steps' using errcode = '22023';
  end if;

  for v_step in select * from jsonb_array_elements(p_steps) loop
    v_index := v_index + 1;
    if jsonb_typeof(v_step) <> 'object'
       or jsonb_typeof(v_step -> 'lessonId') is distinct from 'string'
       or (v_step ->> 'lessonId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'step % does not name a lesson', v_index using errcode = '22023';
    end if;
    v_lesson_id := (v_step ->> 'lessonId')::uuid;
    v_note := btrim(coalesce(v_step ->> 'note', ''));
    if v_step ? 'note' and jsonb_typeof(v_step -> 'note') not in ('string', 'null') then
      raise exception 'the note of step % must be text', v_index using errcode = '22023';
    end if;
    if length(v_note) > 300 then
      raise exception 'the note of step % must have at most 300 characters', v_index using errcode = '22023';
    end if;
    if v_lesson_id = any (v_seen) then
      raise exception 'step % repeats a lesson that is already in the path', v_index using errcode = '22023';
    end if;
    v_seen := v_seen || v_lesson_id;

    select * into v_lesson from public.lessons l where l.id = v_lesson_id and l.workspace_id = p_workspace;
    if not found or not coalesce(app.can_read(v_lesson.workspace_id, null, v_lesson.access, v_lesson.created_by), false) then
      raise exception 'the lesson of step % does not exist in this workspace', v_index using errcode = '22023';
    end if;
    -- Guests would otherwise see a path with holes in it.
    if p_access = 'guest_shared' and v_lesson.access <> 'guest_shared' then
      raise exception 'a path shared with guests can only contain lessons shared with guests (step %)', v_index using errcode = '22023';
    end if;

    step_position := v_index;
    lesson_id := v_lesson_id;
    note := v_note;
    return next;
  end loop;
end
$$;

create function app.create_learning_path(
  p_workspace uuid,
  p_title text,
  p_description text,
  p_access public.access_level,
  p_steps jsonb
) returns public.learning_paths
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_base text;
  v_slug text;
  v_suffix integer := 1;
  v_demo boolean;
  v_row public.learning_paths;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not app.is_workspace_member(p_workspace) then
    raise exception 'workspace not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(p_workspace) then
    raise exception 'only curators of this workspace can add learning paths' using errcode = '42501';
  end if;
  perform 1 from app.validate_learning_path(p_workspace, v_title, p_description, p_access, p_steps);

  v_base := btrim(regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g'), '-');
  v_base := btrim(left(case when length(v_base) < 2 then 'path-' || v_base else v_base end, 60), '-');
  v_slug := v_base;
  while exists (select 1 from public.learning_paths p where p.workspace_id = p_workspace and p.slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base || '-' || v_suffix;
  end loop;

  select w.is_demo into v_demo from public.workspaces w where w.id = p_workspace;

  insert into public.learning_paths (workspace_id, slug, title, description, access, review_status, is_demo, created_by)
  values (p_workspace, v_slug, v_title, coalesce(p_description, ''), p_access, 'draft', v_demo, v_user)
  returning * into v_row;

  insert into public.path_steps (path_id, workspace_id, lesson_id, position, note)
  select v_row.id, p_workspace, s.lesson_id, s.step_position, s.note
  from app.validate_learning_path(p_workspace, v_title, p_description, p_access, p_steps) s;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    p_workspace, v_user, 'content.path_created', 'learning_path', v_row.id::text,
    jsonb_build_object('slug', v_slug, 'title', v_title, 'access', p_access, 'steps', jsonb_array_length(p_steps))
  );
  return v_row;
end
$$;

create function app.update_learning_path(
  p_path uuid,
  p_expected_version integer,
  p_title text,
  p_description text,
  p_access public.access_level,
  p_steps jsonb
) returns public.learning_paths
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_old public.learning_paths;
  v_old_steps jsonb;
  v_new_steps jsonb;
  v_row public.learning_paths;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.learning_paths p where p.id = p_path for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, null, v_old.access, v_old.created_by), false) then
    raise exception 'learning path not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can edit learning paths' using errcode = '42501';
  end if;
  if p_expected_version is distinct from v_old.version then
    raise exception 'the learning path was changed by someone else; reload it and try again' using errcode = 'RA409';
  end if;
  -- Saving replaces every step, so the editor must be able to see every step.
  if exists (
    select 1
    from public.path_steps s
    join public.lessons l on l.id = s.lesson_id
    where s.path_id = p_path
      and not coalesce(app.can_read(l.workspace_id, null, l.access, l.created_by), false)
  ) then
    raise exception 'this path has steps you cannot see, so you cannot replace its steps' using errcode = 'RA409';
  end if;
  perform 1 from app.validate_learning_path(v_old.workspace_id, v_title, p_description, p_access, p_steps);

  select coalesce(jsonb_agg(jsonb_build_object('lessonId', s.lesson_id, 'note', s.note) order by s.position), '[]'::jsonb)
  into v_old_steps
  from public.path_steps s where s.path_id = p_path;
  select coalesce(jsonb_agg(jsonb_build_object('lessonId', s.lesson_id, 'note', s.note) order by s.step_position), '[]'::jsonb)
  into v_new_steps
  from app.validate_learning_path(v_old.workspace_id, v_title, p_description, p_access, p_steps) s;

  if v_old.title = v_title and v_old.description = coalesce(p_description, '') and v_old.access = p_access
     and v_old_steps = v_new_steps then
    return v_old;
  end if;

  update public.learning_paths
  set title = v_title, description = coalesce(p_description, ''), access = p_access,
      version = v_old.version + 1, review_status = 'draft'
  where id = p_path
  returning * into v_row;

  delete from public.path_steps where path_id = p_path;
  insert into public.path_steps (path_id, workspace_id, lesson_id, position, note)
  select p_path, v_old.workspace_id, (s ->> 'lessonId')::uuid, o::integer, s ->> 'note'
  from jsonb_array_elements(v_new_steps) with ordinality as t(s, o);

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_old.workspace_id, v_user, 'content.path_updated', 'learning_path', p_path::text,
    jsonb_build_object(
      'version', v_row.version, 'title', v_title, 'access', p_access,
      'steps_before', v_old_steps, 'steps_after', v_new_steps
    )
  );
  return v_row;
end
$$;

create function app.delete_learning_path(p_path uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_old public.learning_paths;
  v_steps jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_old from public.learning_paths p where p.id = p_path for update;
  if not found or not coalesce(app.can_read(v_old.workspace_id, null, v_old.access, v_old.created_by), false) then
    raise exception 'learning path not found' using errcode = 'P0002';
  end if;
  if not app.can_curate(v_old.workspace_id) then
    raise exception 'only curators of this workspace can delete learning paths' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('lessonId', s.lesson_id, 'note', s.note) order by s.position), '[]'::jsonb)
  into v_steps
  from public.path_steps s where s.path_id = p_path;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_old.workspace_id, v_user, 'content.path_deleted', 'learning_path', p_path::text,
    jsonb_build_object('slug', v_old.slug, 'title', v_old.title, 'version', v_old.version, 'steps', v_steps)
  );
  -- Deleting a path removes its steps. Lessons and learners' progress are untouched.
  delete from public.learning_paths where id = p_path;
end
$$;

revoke execute on function
  app.validate_learning_path(uuid, text, text, public.access_level, jsonb),
  app.create_learning_path(uuid, text, text, public.access_level, jsonb),
  app.update_learning_path(uuid, integer, text, text, public.access_level, jsonb),
  app.delete_learning_path(uuid)
from public;

grant execute on function
  app.create_learning_path(uuid, text, text, public.access_level, jsonb),
  app.update_learning_path(uuid, integer, text, text, public.access_level, jsonb),
  app.delete_learning_path(uuid)
to authenticated;
