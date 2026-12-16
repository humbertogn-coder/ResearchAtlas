-- 0010_translations: Spanish text for concepts, learning paths and lessons.
--
-- English stays the source language. A translation is stored next to the
-- text it translates and is optional everywhere:
--   * entities.translations        {"es": {"title": ..., "summary": ...}}
--   * learning_paths.translations  {"es": {"title": ..., "description": ...,
--                                          "notes": {"<lesson slug>": ...}}}
--   * lesson_versions.body         gains an optional "translations" member:
--                                  {"es": {"based_on_version": n, "title": ...,
--                                          "summary": ..., "objectives": [...],
--                                          "assumptions": [...], "concept": ...,
--                                          "theory": ..., "code": ..., "example": ...}}
--
-- A lesson translation says which English version it was written from. When a
-- curator publishes a new English version without supplying a translation,
-- the previous translation is carried forward unchanged, so the app can show
-- that the Spanish text describes an earlier version instead of losing it.
-- See docs/adr/0016-languages-and-levels.md.

create function app.valid_text_translations(p jsonb, p_fields text[]) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_lang text;
  v_obj jsonb;
  v_key text;
  v_val jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return false;
  end if;
  for v_lang, v_obj in select * from jsonb_each(p) loop
    if v_lang <> 'es' or jsonb_typeof(v_obj) <> 'object' then
      return false;
    end if;
    for v_key, v_val in select * from jsonb_each(v_obj) loop
      if not (v_key = any(p_fields)) then
        return false;
      end if;
      if v_key = 'notes' then
        if jsonb_typeof(v_val) <> 'object' then
          return false;
        end if;
        if exists (
          select 1 from jsonb_each(v_val) n
          where n.key !~ '^[a-z0-9][a-z0-9-]{1,80}$' or jsonb_typeof(n.value) <> 'string' or length(n.value #>> '{}') > 500
        ) then
          return false;
        end if;
      elsif jsonb_typeof(v_val) <> 'string'
         or length(btrim(v_val #>> '{}')) not between 1 and (case when v_key = 'title' then 200 else 2000 end) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end
$$;

alter table public.entities
  add column translations jsonb not null default '{}'::jsonb
  check (app.valid_text_translations(translations, array['title', 'summary']));

alter table public.learning_paths
  add column translations jsonb not null default '{}'::jsonb
  check (app.valid_text_translations(translations, array['title', 'description', 'notes']));

-- ---------------------------------------------------------------------------
-- Lesson bodies: same rules as 0006, plus an optional translation.
-- ---------------------------------------------------------------------------

create or replace function app.validate_lesson_body(p_body jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_key text;
  v_item jsonb;
  v_text text;
  v_ids text[] := '{}';
  v_references jsonb := '[]'::jsonb;
  v_lists jsonb := '{}'::jsonb;
  v_result jsonb;
  v_es jsonb;
  v_es_lists jsonb := '{}'::jsonb;
  v_lang text;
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

  v_result := jsonb_build_object(
    'objectives', v_lists -> 'objectives',
    'assumptions', v_lists -> 'assumptions',
    'concept', btrim(p_body ->> 'concept'),
    'theory', btrim(p_body ->> 'theory'),
    'code', btrim(p_body ->> 'code'),
    'example', btrim(p_body ->> 'example'),
    'references', v_references
  );

  if p_body ? 'translations' and p_body -> 'translations' <> 'null'::jsonb then
    if jsonb_typeof(p_body -> 'translations') <> 'object' then
      raise exception 'translations must be an object keyed by language' using errcode = '22023';
    end if;
    for v_lang in select jsonb_object_keys(p_body -> 'translations') loop
      if v_lang <> 'es' then
        raise exception 'translations are supported for Spanish (es) only, not "%"', v_lang using errcode = '22023';
      end if;
    end loop;
    v_es := p_body #> '{translations,es}';
    if v_es is not null then
      if jsonb_typeof(v_es) <> 'object' then
        raise exception 'the Spanish translation must be an object' using errcode = '22023';
      end if;
      if jsonb_typeof(v_es -> 'based_on_version') is distinct from 'number' then
        raise exception 'the Spanish translation must name the English version it translates' using errcode = '22023';
      end if;
      if (v_es ->> 'based_on_version')::numeric <> floor((v_es ->> 'based_on_version')::numeric)
         or (v_es ->> 'based_on_version')::numeric < 1 then
        raise exception 'the Spanish translation must name the English version it translates' using errcode = '22023';
      end if;
      if jsonb_typeof(v_es -> 'title') is distinct from 'string' or length(btrim(v_es ->> 'title')) not between 1 and 200 then
        raise exception 'the Spanish title must have between 1 and 200 characters' using errcode = '22023';
      end if;
      if jsonb_typeof(v_es -> 'summary') is distinct from 'string' or length(v_es ->> 'summary') > 1000 then
        raise exception 'the Spanish summary must have at most 1000 characters' using errcode = '22023';
      end if;
      foreach v_key in array array['concept', 'theory', 'code', 'example'] loop
        if jsonb_typeof(v_es -> v_key) is distinct from 'string'
           or length(btrim(v_es ->> v_key)) not between 1 and 60000 then
          raise exception 'the Spanish % section must have between 1 and 60000 characters', v_key using errcode = '22023';
        end if;
      end loop;
      foreach v_key in array array['objectives', 'assumptions'] loop
        if jsonb_typeof(v_es -> v_key) is distinct from 'array' or jsonb_array_length(v_es -> v_key) > 12 then
          raise exception 'Spanish % must be a list of at most 12 entries', v_key using errcode = '22023';
        end if;
        for v_item in select * from jsonb_array_elements(v_es -> v_key) loop
          if jsonb_typeof(v_item) <> 'string' or length(btrim(v_item #>> '{}')) not between 1 and 400 then
            raise exception 'each Spanish entry of % must have between 1 and 400 characters', v_key using errcode = '22023';
          end if;
        end loop;
        v_es_lists := v_es_lists || jsonb_build_object(
          v_key, (select coalesce(jsonb_agg(btrim(e #>> '{}')), '[]'::jsonb) from jsonb_array_elements(v_es -> v_key) e));
      end loop;
      v_result := v_result || jsonb_build_object('translations', jsonb_build_object('es', jsonb_build_object(
        'based_on_version', (v_es ->> 'based_on_version')::integer,
        'title', btrim(v_es ->> 'title'),
        'summary', btrim(v_es ->> 'summary'),
        'objectives', v_es_lists -> 'objectives',
        'assumptions', v_es_lists -> 'assumptions',
        'concept', btrim(v_es ->> 'concept'),
        'theory', btrim(v_es ->> 'theory'),
        'code', btrim(v_es ->> 'code'),
        'example', btrim(v_es ->> 'example')
      )));
    end if;
  end if;

  return v_result;
end
$$;

-- ---------------------------------------------------------------------------
-- Publishing: as in 0006, but a version published without a translation
-- keeps the previous version's translation (with its based_on_version).
-- ---------------------------------------------------------------------------

create or replace function app.publish_lesson_version(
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

  -- An edit that does not mention the translation keeps it as it was.
  if not (p_body ? 'translations') and v_current.body ? 'translations' then
    v_body := v_body || jsonb_build_object('translations', v_current.body -> 'translations');
  end if;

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

revoke execute on function app.valid_text_translations(jsonb, text[]) from public;
revoke execute on function
  app.validate_lesson_body(jsonb),
  app.publish_lesson_version(uuid, integer, text, text, text, integer, text, public.access_level, text, jsonb, text)
from public;
grant execute on function
  app.publish_lesson_version(uuid, integer, text, text, text, integer, text, public.access_level, text, jsonb, text)
to authenticated;
