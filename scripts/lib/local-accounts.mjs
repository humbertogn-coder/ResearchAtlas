// Local accounts: real people's sign-ins added to a local or private-demo
// database with `npm run user:add` (see docs/adr/0017-local-accounts.md).
//
// A local account is any row of auth.users whose email is not on the demo
// domain. Local accounts are never written to the seed files or to the
// repository; they live only in the database they were added to.
//
//   * `db:seed` leaves local accounts alone and gives them back their
//     memberships in the demo workspaces it recreates.
//   * `db:reset` refuses to run while local accounts exist, unless told to
//     drop them.
//
// All functions take a connected `pg` client with owner rights (the admin
// connection of scripts/lib/env.mjs). Callers manage transactions.

import { DEMO_EMAIL_DOMAIN } from '../../db/seed/demo-data.mjs';

export { DEMO_EMAIL_DOMAIN };

export const WORKSPACE_ROLES = ['owner', 'admin', 'pi', 'member', 'guest'];

export const ROLE_DESCRIPTIONS = {
  owner: 'runs the workspace; can designate reviewers and curators',
  admin: 'helps run the workspace; can designate reviewers and curators',
  pi: 'principal investigator; reviews and curates content by role',
  member: 'reads, learns and tracks progress; rights can be added in Settings',
  guest: 'sees only what is shared with guests',
};

export const PASSWORD_MIN_LENGTH = 12;
// The sign-in form accepts at most 200 characters (packages/domain/src/api.ts).
export const PASSWORD_MAX_LENGTH = 200;

const DEMO_SUFFIX = `@${DEMO_EMAIL_DOMAIN}`;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Normalize an email the way the sign-in form does, and check it can be a local account. */
export function normalizeEmail(raw) {
  const value = String(raw ?? '').trim().toLowerCase();
  if (!value) return { ok: false, error: 'Enter an email address.' };
  if (value.length > 254 || !EMAIL_PATTERN.test(value)) return { ok: false, error: `"${value}" is not an email address.` };
  if (value.endsWith(DEMO_SUFFIX)) {
    return { ok: false, error: `Addresses on ${DEMO_EMAIL_DOMAIN} are demo accounts and are replaced by "npm run db:seed". Use another address.` };
  }
  return { ok: true, value };
}

export function checkDisplayName(raw) {
  const value = String(raw ?? '').trim();
  if (value.length < 1 || value.length > 120) return { ok: false, error: 'The name must have 1 to 120 characters.' };
  return { ok: true, value };
}

/** Return a problem with a new password, or null when it is acceptable. */
export function checkNewPassword(password, confirmation) {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Use at most ${PASSWORD_MAX_LENGTH} characters.`;
  if (password.trim() !== password) return 'The password cannot start or end with a space.';
  if (password !== confirmation) return 'The two passwords do not match.';
  return null;
}

export async function usesLocalAuthShim(client) {
  const { rows } = await client.query("select to_regclass('auth.identities') is null as shim, to_regclass('auth.users') is not null as users");
  return rows[0].shim && rows[0].users;
}

export async function countLocalAccounts(client) {
  const exists = (await client.query("select to_regclass('auth.users') as t")).rows[0].t !== null;
  if (!exists) return 0;
  const { rows } = await client.query('select count(*)::int as n from auth.users where right(email, $1) <> $2', [DEMO_SUFFIX.length, DEMO_SUFFIX]);
  return rows[0].n;
}

/** Workspaces, the one with the most lessons first (it is offered as the default). */
export async function listWorkspaces(client) {
  const { rows } = await client.query(
    `select w.id, w.slug, w.name, w.is_demo
     from public.workspaces w
     order by (select count(*) from public.lessons l where l.workspace_id = w.id) desc, w.name`,
  );
  return rows;
}

export async function findAccount(client, email) {
  const { rows } = await client.query(
    `select u.id, u.email, u.created_at, u.disabled_at, p.display_name, p.career_stage
     from auth.users u left join public.profiles p on p.id = u.id
     where u.email = $1`,
    [email],
  );
  return rows[0] ?? null;
}

/** Local accounts with their workspace memberships. Never returns password hashes. */
export async function listLocalAccounts(client) {
  const { rows } = await client.query(
    `select u.email, p.display_name, u.created_at, u.disabled_at,
            coalesce(json_agg(json_build_object('workspace', w.slug, 'role', m.role, 'status', m.status,
                                                'canReview', m.can_review, 'canCurate', m.can_curate)
                              order by w.slug) filter (where w.id is not null), '[]') as memberships
     from auth.users u
     left join public.profiles p on p.id = u.id
     left join public.workspace_memberships m on m.user_id = u.id
     left join public.workspaces w on w.id = m.workspace_id
     where right(u.email, $1) <> $2
     group by u.id, p.display_name
     order by u.email`,
    [DEMO_SUFFIX.length, DEMO_SUFFIX],
  );
  return rows;
}

/**
 * Create a local account, or update an existing one, and give it a membership.
 *
 * `passwordHash` is required for a new account; for an existing account it
 * replaces the password when given and keeps it when null. Re-running with the
 * same answers changes nothing except what was asked. Records an audit event
 * in the workspace. Run inside a transaction.
 */
export async function upsertLocalAccount(client, { email, displayName, careerStage = null, workspaceSlug, role, passwordHash = null }) {
  const normalized = normalizeEmail(email);
  if (!normalized.ok) throw new Error(normalized.error);
  const name = checkDisplayName(displayName);
  if (!name.ok) throw new Error(name.error);
  if (!WORKSPACE_ROLES.includes(role)) throw new Error(`Unknown role "${role}". Use one of: ${WORKSPACE_ROLES.join(', ')}.`);
  if (careerStage !== null && String(careerStage).length > 60) throw new Error('The career stage must have at most 60 characters.');

  const workspace = (await client.query('select id from public.workspaces where slug = $1', [workspaceSlug])).rows[0];
  if (!workspace) throw new Error(`No workspace with the slug "${workspaceSlug}". Run "npm run db:seed" if the demo workspaces are missing.`);

  const existing = await findAccount(client, normalized.value);
  if (!existing && !passwordHash) throw new Error('A new account needs a password.');

  let userId;
  if (existing) {
    userId = existing.id;
    if (passwordHash) {
      await client.query('update auth.users set encrypted_password = $2, updated_at = now() where id = $1', [userId, passwordHash]);
    }
  } else {
    userId = (await client.query('insert into auth.users (email, encrypted_password) values ($1, $2) returning id', [normalized.value, passwordHash])).rows[0].id;
  }

  await client.query(
    `insert into public.profiles (id, display_name, career_stage, is_demo) values ($1, $2, $3, false)
     on conflict (id) do update set display_name = excluded.display_name, career_stage = excluded.career_stage`,
    [userId, name.value, careerStage],
  );

  const before = (await client.query('select role, status from public.workspace_memberships where workspace_id = $1 and user_id = $2', [workspace.id, userId])).rows[0];
  // A guest cannot hold review or curation rights (constraints of 0003 and 0005).
  await client.query(
    `insert into public.workspace_memberships (workspace_id, user_id, role, status) values ($1, $2, $3, 'active')
     on conflict (workspace_id, user_id) do update
       set role = excluded.role, status = 'active',
           can_review = case when excluded.role = 'guest' then false else public.workspace_memberships.can_review end,
           can_curate = case when excluded.role = 'guest' then false else public.workspace_memberships.can_curate end,
           updated_at = now()`,
    [workspace.id, userId, role],
  );
  const membership = !before ? 'added' : before.role === role && before.status === 'active' ? 'unchanged' : 'updated';

  await client.query(
    `insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
     values ($1, null, 'members.local_account_saved', 'membership', $2, $3)`,
    [
      workspace.id,
      userId,
      JSON.stringify({ tool: 'scripts/user.mjs', account: existing ? 'existing' : 'created', passwordChanged: Boolean(existing && passwordHash), membership, role }),
    ],
  );

  return { userId, created: !existing, passwordChanged: Boolean(existing && passwordHash), membership };
}

/** Memberships of local accounts in demo workspaces, keyed by workspace slug (before `db:seed` deletes those workspaces). */
export async function captureLocalMemberships(client) {
  const { rows } = await client.query(
    `select w.slug as workspace, m.user_id, m.role, m.status, m.can_review, m.can_curate
     from public.workspace_memberships m
     join public.workspaces w on w.id = m.workspace_id
     join auth.users u on u.id = m.user_id
     where w.is_demo and right(u.email, $1) <> $2`,
    [DEMO_SUFFIX.length, DEMO_SUFFIX],
  );
  return rows;
}

/** Put back memberships captured by captureLocalMemberships. Returns those whose workspace no longer exists. */
export async function restoreLocalMemberships(client, captured) {
  const skipped = [];
  for (const row of captured) {
    const workspace = (await client.query('select id from public.workspaces where slug = $1', [row.workspace])).rows[0];
    if (!workspace) {
      skipped.push(row);
      continue;
    }
    await client.query(
      `insert into public.workspace_memberships (workspace_id, user_id, role, status, can_review, can_curate)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (workspace_id, user_id) do nothing`,
      [workspace.id, row.user_id, row.role, row.status, row.can_review, row.can_curate],
    );
  }
  return skipped;
}
