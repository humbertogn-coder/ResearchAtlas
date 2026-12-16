import { scryptSync, timingSafeEqual } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  captureLocalMemberships,
  checkNewPassword,
  countLocalAccounts,
  listLocalAccounts,
  normalizeEmail,
  restoreLocalMemberships,
  upsertLocalAccount,
  usesLocalAuthShim,
} from '../../scripts/lib/local-accounts.mjs';
import { hashPassword } from '../../scripts/lib/password.mjs';
import { workspaces } from '../support/env';
import { become, connect, count, expectRefused, inCleanTransaction, loadFixtures, resetRole, type Fixtures } from './helpers';

/**
 * Tests of local accounts (scripts/lib/local-accounts.mjs, used by
 * `npm run user:add` and by `db:seed`). The address below is invented and on a
 * reserved domain. Every test is rolled back.
 */

const EMAIL = 'local.person@example.org';
const PASSWORD = 'correct horse battery staple';

let admin: pg.Client;
let f: Fixtures;

beforeAll(async () => {
  admin = await connect('admin');
  f = await loadFixtures(admin);
});

afterAll(async () => {
  await admin?.end();
});

const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);

/** Check a password against a stored hash the way apps/web/src/server/auth/password.ts does. */
function verifies(password: string, encoded: string): boolean {
  const [scheme, N, r, p, salt, hash] = encoded.split('$');
  expect(scheme).toBe('scrypt');
  const expected = Buffer.from(hash!, 'base64url');
  const actual = scryptSync(password.normalize('NFKC'), Buffer.from(salt!, 'base64url'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: 128 * Number(N) * Number(r) * 2,
  });
  return timingSafeEqual(actual, expected);
}

const storedHash = async (email: string) =>
  (await admin.query<{ encrypted_password: string }>('select encrypted_password from auth.users where email = $1', [email])).rows[0]!.encrypted_password;

const membership = async (userId: string, workspaceId: string) =>
  (
    await admin.query<{ role: string; status: string; can_review: boolean; can_curate: boolean }>(
      'select role, status, can_review, can_curate from public.workspace_memberships where user_id = $1 and workspace_id = $2',
      [userId, workspaceId],
    )
  ).rows[0];

const add = (overrides: Partial<Parameters<typeof upsertLocalAccount>[1]> = {}) =>
  upsertLocalAccount(admin, {
    email: EMAIL,
    displayName: 'Local Person',
    careerStage: 'PhD student',
    workspaceSlug: workspaces.north,
    role: 'member',
    passwordHash: hashPassword(PASSWORD),
    ...overrides,
  });

describe('input checks', () => {
  it('normalizes emails like the sign-in form and keeps demo addresses for the seed', () => {
    expect(normalizeEmail('  Local.Person@Example.ORG ')).toEqual({ ok: true, value: EMAIL });
    expect(normalizeEmail('not-an-address').ok).toBe(false);
    expect(normalizeEmail('').ok).toBe(false);
    expect(normalizeEmail('pi.north@atlas-demo.example').ok).toBe(false);
    expect(normalizeEmail('PI.North@Atlas-Demo.Example').ok).toBe(false);
  });

  it('asks for long, repeated passwords', () => {
    expect(checkNewPassword('short-pw', 'short-pw')).toMatch(/at least 12/);
    expect(checkNewPassword(PASSWORD, `${PASSWORD}!`)).toMatch(/do not match/);
    expect(checkNewPassword(` ${PASSWORD}`, ` ${PASSWORD}`)).toMatch(/space/);
    expect(checkNewPassword('x'.repeat(201), 'x'.repeat(201))).toMatch(/at most 200/);
    expect(checkNewPassword(PASSWORD, PASSWORD)).toBeNull();
  });
});

describe('adding a local account', () => {
  it('detects the local sign-in of ResearchAtlas', async () => {
    expect(await usesLocalAuthShim(admin)).toBe(true);
  });

  it('creates a sign-in, a profile and a membership, and leaves a trace', async () => {
    await asAdmin(async () => {
      expect(await countLocalAccounts(admin)).toBe(0);
      const result = await add({ email: '  LOCAL.person@example.org' });
      expect(result).toMatchObject({ created: true, passwordChanged: false, membership: 'added' });

      expect(verifies(PASSWORD, await storedHash(EMAIL))).toBe(true);
      expect(verifies('a wrong password', await storedHash(EMAIL))).toBe(false);
      const profile = (await admin.query('select display_name, career_stage, is_demo from public.profiles where id = $1', [result.userId])).rows[0];
      expect(profile).toEqual({ display_name: 'Local Person', career_stage: 'PhD student', is_demo: false });
      expect(await membership(result.userId, f.workspaces.north)).toEqual({ role: 'member', status: 'active', can_review: false, can_curate: false });
      expect(await countLocalAccounts(admin)).toBe(1);

      const { rows } = await admin.query('select workspace_id, actor_id, target_id, metadata from public.audit_events where action = $1', ['members.local_account_saved']);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ workspace_id: f.workspaces.north, actor_id: null, target_id: result.userId });
      expect(JSON.stringify(rows[0].metadata)).not.toMatch(/scrypt|password"/);
    });
  });

  it('gives the new member the same view as a demo member, and nothing of other workspaces', async () => {
    await asAdmin(async () => {
      const { userId } = await add();
      const visible = async (user: string, sql: string, params: unknown[] = []) => {
        await resetRole(admin);
        await become(admin, user);
        const n = await count(admin, sql, params);
        await resetRole(admin);
        return n;
      };
      for (const sql of ['select 1 from public.entities', 'select 1 from public.lessons', 'select 1 from public.learning_paths', 'select 1 from public.workspaces']) {
        expect(await visible(userId, sql)).toBe(await visible(f.users.northStudent, sql));
      }
      expect(await visible(f.users.harborPi, 'select 1 from public.entities where workspace_id = $1', [f.workspaces.harbor])).toBeGreaterThan(0);
      expect(await visible(userId, 'select 1 from public.entities where workspace_id = $1', [f.workspaces.harbor])).toBe(0);
      await become(admin, userId);
      await expectRefused(admin, 'select 1 from auth.users', [], ['42501']);
    });
  });

  it('updates an existing account without touching the password unless asked', async () => {
    await asAdmin(async () => {
      const { userId } = await add();
      const firstHash = await storedHash(EMAIL);

      const same = await add({ passwordHash: null });
      expect(same).toMatchObject({ userId, created: false, passwordChanged: false, membership: 'unchanged' });
      expect(await storedHash(EMAIL)).toBe(firstHash);

      const promoted = await add({ role: 'owner', displayName: 'Local Person (owner)', passwordHash: null });
      expect(promoted.membership).toBe('updated');
      expect((await membership(userId, f.workspaces.north))!.role).toBe('owner');

      const changed = await add({ passwordHash: hashPassword('another long passphrase') });
      expect(changed.passwordChanged).toBe(true);
      expect(verifies('another long passphrase', await storedHash(EMAIL))).toBe(true);
      expect(verifies(PASSWORD, await storedHash(EMAIL))).toBe(false);
    });
  });

  it('takes review and curation rights away from a member who becomes a guest', async () => {
    await asAdmin(async () => {
      const { userId } = await add();
      await admin.query('update public.workspace_memberships set can_review = true, can_curate = true where user_id = $1', [userId]);
      await add({ role: 'guest', passwordHash: null });
      expect(await membership(userId, f.workspaces.north)).toEqual({ role: 'guest', status: 'active', can_review: false, can_curate: false });
    });
  });

  it('refuses demo addresses, unknown workspaces and roles, and new accounts without a password', async () => {
    await asAdmin(async () => {
      await expect(add({ email: 'pi.north@atlas-demo.example' })).rejects.toThrow(/demo accounts/);
      await expect(add({ workspaceSlug: 'no-such-workspace' })).rejects.toThrow(/No workspace/);
      await expect(add({ role: 'superuser' })).rejects.toThrow(/Unknown role/);
      await expect(add({ passwordHash: null })).rejects.toThrow(/needs a password/);
      await expect(add({ displayName: '   ' })).rejects.toThrow(/1 to 120/);
      expect(await countLocalAccounts(admin)).toBe(0);
    });
  });
});

describe('reloading the demo data', () => {
  it('lists local accounts without password hashes', async () => {
    await asAdmin(async () => {
      await add({ role: 'pi' });
      const accounts = await listLocalAccounts(admin);
      expect(accounts).toHaveLength(1);
      expect(accounts[0]).toMatchObject({ email: EMAIL, display_name: 'Local Person', memberships: [{ workspace: workspaces.north, role: 'pi', status: 'active' }] });
      expect(JSON.stringify(accounts)).not.toMatch(/scrypt/);
    });
  });

  it('gives local accounts back their memberships when a demo workspace is recreated', async () => {
    await asAdmin(async () => {
      const { userId } = await add({ role: 'admin' });
      await admin.query('update public.workspace_memberships set can_curate = true where user_id = $1', [userId]);
      const captured = await captureLocalMemberships(admin);
      expect(captured).toEqual([{ workspace: workspaces.north, user_id: userId, role: 'admin', status: 'active', can_review: false, can_curate: true }]);

      // What `db:seed` does: delete the demo workspaces and create them again with new ids.
      await admin.query('delete from public.workspaces where is_demo');
      expect(await count(admin, 'select 1 from public.workspace_memberships where user_id = $1', [userId])).toBe(0);
      expect(await count(admin, 'select 1 from public.profiles where id = $1', [userId])).toBe(1);
      const { rows } = await admin.query<{ id: string }>(
        "insert into public.workspaces (slug, name, is_demo) values ($1, 'Recreated', true) returning id",
        [workspaces.north],
      );

      expect(await restoreLocalMemberships(admin, captured)).toEqual([]);
      expect(await membership(userId, rows[0]!.id)).toEqual({ role: 'admin', status: 'active', can_review: false, can_curate: true });
      // Restoring twice changes nothing.
      await restoreLocalMemberships(admin, captured);
      expect(await count(admin, 'select 1 from public.workspace_memberships where user_id = $1', [userId])).toBe(1);
    });
  });

  it('reports memberships whose workspace is gone instead of failing', async () => {
    await asAdmin(async () => {
      await add();
      const captured = await captureLocalMemberships(admin);
      await admin.query('delete from public.workspaces where is_demo');
      expect(await restoreLocalMemberships(admin, captured)).toEqual(captured);
    });
  });

  it('never counts demo accounts as local accounts', async () => {
    await asAdmin(async () => {
      expect(await count(admin, 'select 1 from auth.users')).toBeGreaterThan(0);
      expect(await countLocalAccounts(admin)).toBe(0);
      expect(await captureLocalMemberships(admin)).toEqual([]);
    });
  });
});
