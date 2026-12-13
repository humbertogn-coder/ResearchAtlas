-- 0003_content_review: who may review learning content, the review history,
-- and the single controlled write path that changes a review status.
--
-- Content tables stay read-only for application users. A review is recorded
-- by calling app.review_content(), which checks that the caller can read the
-- record and is a reviewer of its workspace, changes the status, appends a
-- row to review_decisions and writes an audit event, all in one transaction.
-- See docs/adr/0007-content-review.md.

create type public.review_target as enum ('entity', 'relationship', 'lesson');
create type public.review_decision as enum ('approved', 'reopened');

-- Reviewing is a scientific responsibility, not an administrative one. A PI
-- can always review; anyone else needs this flag, set per workspace.
alter table public.workspace_memberships
  add column can_review boolean not null default false,
  add constraint workspace_memberships_guest_cannot_review check (not (role = 'guest' and can_review));

-- A lesson review applies to one version of the lesson.
alter table public.lessons
  add column reviewed_by uuid references public.profiles (id),
  add column reviewed_at timestamptz,
  add column reviewed_version integer,
  add constraint lessons_review_fields_together check (
    (reviewed_by is null) = (reviewed_at is null) and (reviewed_at is null) = (reviewed_version is null)
  );

create function app.can_review(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_memberships m
    where m.workspace_id = ws
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role <> 'guest'
      and (m.role = 'pi' or m.can_review)
  )
$$;

revoke execute on function app.can_review(uuid) from public;
grant execute on function app.can_review(uuid) to authenticated;

-- Append-only history of review decisions.
create table public.review_decisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  target_type public.review_target not null,
  target_id uuid not null,
  decision public.review_decision not null,
  resulting_status public.review_status not null,
  lesson_version integer,
  note text not null default '' check (length(note) <= 2000),
  reviewer_id uuid not null references public.profiles (id),
  -- True when the reviewer is also the person who created the record. Allowed
  -- (small groups often have one expert), but never hidden.
  self_review boolean not null default false,
  created_at timestamptz not null default now(),
  check ((target_type = 'lesson') = (lesson_version is not null))
);

create index review_decisions_target_idx
  on public.review_decisions (workspace_id, target_type, target_id, created_at desc);

create trigger review_decisions_immutable before update on public.review_decisions
  for each row execute function app.reject_update();

alter table public.review_decisions enable row level security;

-- The history (including reviewer notes) is for full members who can read the
-- record it is about. Guests see the resulting status on the record itself.
create policy review_decisions_select on public.review_decisions
  for select to authenticated
  using (
    app.is_full_member(workspace_id)
    and case target_type
      when 'entity' then exists (
        select 1 from public.entities e
        where e.id = review_decisions.target_id and e.workspace_id = review_decisions.workspace_id)
      when 'relationship' then exists (
        select 1 from public.relationships r
        where r.id = review_decisions.target_id and r.workspace_id = review_decisions.workspace_id)
      when 'lesson' then exists (
        select 1 from public.lessons l
        where l.id = review_decisions.target_id and l.workspace_id = review_decisions.workspace_id)
    end
  );

grant select on public.review_decisions to authenticated;

-- ---------------------------------------------------------------------------
-- The write path
--
-- SECURITY DEFINER: it bypasses row-level security, so every check a policy
-- would make is made explicitly below, for the calling identity.
--
-- Errors use SQLSTATE codes the API maps to HTTP statuses:
--   28000  no identity                              -> 401
--   P0002  record missing or not readable by caller -> 404
--   42501  caller is not a reviewer                  -> 403
--   RA409  decision does not fit the current status  -> 409
-- ---------------------------------------------------------------------------

create function app.review_content(
  p_target_type public.review_target,
  p_target_id uuid,
  p_decision public.review_decision,
  p_note text default ''
) returns public.review_decisions
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_workspace uuid;
  v_project uuid;
  v_access public.access_level;
  v_creator uuid;
  v_status public.review_status;
  v_version integer;
  v_source uuid;
  v_target uuid;
  v_readable boolean := false;
  v_new public.review_status;
  v_note text := btrim(coalesce(p_note, ''));
  v_row public.review_decisions;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if length(v_note) > 2000 then
    raise exception 'note is longer than 2000 characters' using errcode = '22001';
  end if;

  -- Read and lock the record, then decide whether the caller may read it.
  if p_target_type = 'entity' then
    select e.workspace_id, e.project_id, e.access, e.created_by, e.review_status
      into v_workspace, v_project, v_access, v_creator, v_status
      from public.entities e where e.id = p_target_id for update;
    v_readable := found and app.can_read(v_workspace, v_project, v_access, v_creator);

  elsif p_target_type = 'relationship' then
    select r.workspace_id, r.project_id, r.access, r.created_by, r.review_status, r.source_id, r.target_id
      into v_workspace, v_project, v_access, v_creator, v_status, v_source, v_target
      from public.relationships r where r.id = p_target_id for update;
    -- Same rule as the select policy: the edge and both endpoints.
    v_readable := found
      and app.can_read(v_workspace, v_project, v_access, v_creator)
      and exists (
        select 1 from public.entities s
        where s.id = v_source and app.can_read(s.workspace_id, s.project_id, s.access, s.created_by))
      and exists (
        select 1 from public.entities t
        where t.id = v_target and app.can_read(t.workspace_id, t.project_id, t.access, t.created_by));

  else
    select l.workspace_id, l.access, l.created_by, l.review_status, l.current_version
      into v_workspace, v_access, v_creator, v_status, v_version
      from public.lessons l where l.id = p_target_id for update;
    v_readable := found and app.can_read(v_workspace, null, v_access, v_creator);
  end if;

  -- A record the caller cannot read is reported exactly like a missing one.
  if not coalesce(v_readable, false) then
    raise exception 'record not found' using errcode = 'P0002';
  end if;
  if not app.can_review(v_workspace) then
    raise exception 'only reviewers of this workspace can record a review' using errcode = '42501';
  end if;

  if p_decision = 'approved' then
    if v_status not in ('draft', 'proposed') then
      raise exception 'cannot approve a record whose status is %', v_status using errcode = 'RA409';
    end if;
    v_new := 'reviewed';
  else
    if v_status <> 'reviewed' then
      raise exception 'cannot reopen a record whose status is %', v_status using errcode = 'RA409';
    end if;
    v_new := 'draft';
  end if;

  if p_target_type = 'entity' then
    update public.entities
       set review_status = v_new,
           reviewed_by = case when v_new = 'reviewed' then v_user end,
           reviewed_at = case when v_new = 'reviewed' then now() end
     where id = p_target_id;
  elsif p_target_type = 'relationship' then
    update public.relationships
       set review_status = v_new,
           reviewed_by = case when v_new = 'reviewed' then v_user end,
           reviewed_at = case when v_new = 'reviewed' then now() end
     where id = p_target_id;
  else
    update public.lessons
       set review_status = v_new,
           reviewed_by = case when v_new = 'reviewed' then v_user end,
           reviewed_at = case when v_new = 'reviewed' then now() end,
           reviewed_version = case when v_new = 'reviewed' then v_version end
     where id = p_target_id;
  end if;

  insert into public.review_decisions
    (workspace_id, target_type, target_id, decision, resulting_status, lesson_version, note, reviewer_id, self_review)
  values
    (v_workspace, p_target_type, p_target_id, p_decision, v_new, v_version, v_note, v_user,
     v_creator is not null and v_creator = v_user)
  returning * into v_row;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_workspace, v_user, 'content.review_' || p_decision::text, p_target_type::text, p_target_id::text,
    jsonb_build_object('resulting_status', v_new, 'decision_id', v_row.id)
  );

  return v_row;
end
$$;

revoke execute on function app.review_content(public.review_target, uuid, public.review_decision, text) from public;
grant execute on function app.review_content(public.review_target, uuid, public.review_decision, text) to authenticated;
