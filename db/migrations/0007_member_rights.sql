-- 0007_member_rights: designating reviewers and curators from the app.
--
-- Until now can_review and can_curate were set in the database by hand.
-- app.set_member_rights is the only write path for them. Membership rows stay
-- read-only for application users.
--
-- Who may designate: the owner, an admin or the principal investigator of the
-- workspace ("managers"). Whom: active full members. A guest can hold neither
-- right, and the PI holds both by role, so neither can be changed here.
-- Designating yourself is allowed and is recorded like any other change.

create function app.can_manage_members(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_memberships m
    where m.workspace_id = ws
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role in ('owner', 'admin', 'pi')
  )
$$;

create function app.set_member_rights(
  p_workspace uuid,
  p_user uuid,
  p_can_review boolean,
  p_can_curate boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_old public.workspace_memberships;
begin
  if v_actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  -- The member list is visible to full members only; to anyone else the
  -- workspace and its members do not exist.
  if not app.is_full_member(p_workspace) then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if not app.can_manage_members(p_workspace) then
    raise exception 'only the owner, an admin or the principal investigator can change these rights' using errcode = '42501';
  end if;
  if p_can_review is null or p_can_curate is null then
    raise exception 'both rights must be stated' using errcode = '22023';
  end if;

  select * into v_old
  from public.workspace_memberships m
  where m.workspace_id = p_workspace and m.user_id = p_user and m.status = 'active'
  for update;
  if not found then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if v_old.role = 'guest' then
    raise exception 'a guest cannot review or curate content' using errcode = '22023';
  end if;
  if v_old.role = 'pi' then
    raise exception 'the principal investigator reviews and curates by role' using errcode = '22023';
  end if;
  if v_old.can_review = p_can_review and v_old.can_curate = p_can_curate then
    return false;
  end if;

  update public.workspace_memberships
  set can_review = p_can_review, can_curate = p_can_curate, updated_at = now()
  where workspace_id = p_workspace and user_id = p_user;

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    p_workspace, v_actor, 'members.rights_changed', 'membership', p_user::text,
    jsonb_build_object(
      'can_review', jsonb_build_object('from', v_old.can_review, 'to', p_can_review),
      'can_curate', jsonb_build_object('from', v_old.can_curate, 'to', p_can_curate),
      'self', v_actor = p_user
    )
  );
  return true;
end
$$;

revoke execute on function
  app.can_manage_members(uuid),
  app.set_member_rights(uuid, uuid, boolean, boolean)
from public;

grant execute on function
  app.can_manage_members(uuid),
  app.set_member_rights(uuid, uuid, boolean, boolean)
to authenticated;
