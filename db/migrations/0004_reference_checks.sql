-- 0004_reference_checks: a reviewer records that a citation of a lesson was
-- compared with its source, or that a problem was found.
--
-- Lesson versions are immutable, so the state of a citation is not stored in
-- the lesson body. It is the latest row of an append-only history, written
-- only through app.check_reference(). See docs/adr/0008-citation-checks.md.

create type public.reference_check_outcome as enum (
  'confirmed',  -- the citation matches the source
  'problem',    -- something is wrong with the citation; the note says what
  'withdrawn'   -- the previous check no longer stands; the citation is unchecked again
);

create table public.reference_checks (
  -- Identity order is the order of the history, also within one transaction.
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  lesson_id uuid not null,
  lesson_version integer not null,
  -- The `id` of an entry in lesson_versions.body -> 'references'.
  reference_id text not null check (reference_id ~ '^[a-z0-9-]{2,80}$'),
  outcome public.reference_check_outcome not null,
  note text not null default '' check (length(note) <= 2000),
  checker_id uuid not null references public.profiles (id),
  -- True when the checker also created the lesson.
  self_check boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (lesson_id, workspace_id)
    references public.lessons (id, workspace_id) on delete cascade,
  -- A check is about the citation text of one immutable version.
  foreign key (lesson_id, lesson_version)
    references public.lesson_versions (lesson_id, version) on delete cascade,
  check (outcome <> 'problem' or length(btrim(note)) > 0)
);

create index reference_checks_latest_idx
  on public.reference_checks (lesson_id, lesson_version, reference_id, id desc);

create trigger reference_checks_immutable before update on public.reference_checks
  for each row execute function app.reject_update();

alter table public.reference_checks enable row level security;

-- Whoever can read the lesson can read the state of its citations, including
-- a reported problem. (The checker's name still follows the member-directory
-- rule on profiles, so guests do not see it.)
create policy reference_checks_select on public.reference_checks
  for select to authenticated
  using (
    exists (
      select 1 from public.lessons l
      where l.id = reference_checks.lesson_id and l.workspace_id = reference_checks.workspace_id
    )
  );

grant select on public.reference_checks to authenticated;

-- Current state of each checked citation: the latest history row, unless it
-- withdrew the check. security_invoker makes the view obey the caller's
-- row-level security on reference_checks.
create view public.reference_check_state
with (security_invoker = true) as
  select latest.*
  from (
    select distinct on (c.lesson_id, c.lesson_version, c.reference_id) c.*
    from public.reference_checks c
    order by c.lesson_id, c.lesson_version, c.reference_id, c.id desc
  ) latest
  where latest.outcome <> 'withdrawn';

grant select on public.reference_check_state to authenticated;

-- ---------------------------------------------------------------------------
-- The write path. SECURITY DEFINER, like app.review_content: every check a
-- policy would make is made explicitly for the calling identity.
--
--   28000  no identity                                        -> 401
--   P0002  lesson not readable, or no such citation in it     -> 404
--   42501  caller is not a reviewer                           -> 403
--   22023  a problem was reported without saying what it is   -> 400
--   RA409  the citation is already in the requested state     -> 409
-- ---------------------------------------------------------------------------

create function app.check_reference(
  p_lesson_id uuid,
  p_reference_id text,
  p_outcome public.reference_check_outcome,
  p_note text default ''
) returns public.reference_checks
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_workspace uuid;
  v_access public.access_level;
  v_creator uuid;
  v_version integer;
  v_current public.reference_check_outcome;
  v_note text := btrim(coalesce(p_note, ''));
  v_row public.reference_checks;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if length(v_note) > 2000 then
    raise exception 'note is longer than 2000 characters' using errcode = '22001';
  end if;

  -- Locking the lesson row serializes checks on the same lesson.
  select l.workspace_id, l.access, l.created_by, l.current_version
    into v_workspace, v_access, v_creator, v_version
    from public.lessons l where l.id = p_lesson_id for update;

  if not found or not coalesce(app.can_read(v_workspace, null, v_access, v_creator), false) then
    raise exception 'lesson not found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.lesson_versions v
    cross join lateral jsonb_array_elements(v.body -> 'references') as ref
    where v.lesson_id = p_lesson_id and v.version = v_version and ref ->> 'id' = p_reference_id
  ) then
    raise exception 'citation not found in the current version of the lesson' using errcode = 'P0002';
  end if;

  if not app.can_review(v_workspace) then
    raise exception 'only reviewers of this workspace can check citations' using errcode = '42501';
  end if;

  if p_outcome = 'problem' and v_note = '' then
    raise exception 'describe the problem with the citation' using errcode = '22023';
  end if;

  select c.outcome into v_current
    from public.reference_checks c
    where c.lesson_id = p_lesson_id and c.lesson_version = v_version and c.reference_id = p_reference_id
    order by c.id desc
    limit 1;
  -- No history, or a withdrawn check, both mean "unchecked".
  if p_outcome = coalesce(v_current, 'withdrawn') then
    raise exception 'the citation is already in that state' using errcode = 'RA409';
  end if;

  insert into public.reference_checks
    (workspace_id, lesson_id, lesson_version, reference_id, outcome, note, checker_id, self_check)
  values
    (v_workspace, p_lesson_id, v_version, p_reference_id, p_outcome, v_note, v_user,
     v_creator is not null and v_creator = v_user)
  returning * into v_row;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_workspace, v_user, 'content.reference_' || p_outcome::text, 'lesson_reference', p_lesson_id::text,
    jsonb_build_object('reference_id', p_reference_id, 'lesson_version', v_version, 'check_id', v_row.id)
  );

  return v_row;
end
$$;

revoke execute on function app.check_reference(uuid, text, public.reference_check_outcome, text) from public;
grant execute on function app.check_reference(uuid, text, public.reference_check_outcome, text) to authenticated;
