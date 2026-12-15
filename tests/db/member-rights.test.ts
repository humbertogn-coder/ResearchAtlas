import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { become, connect, expectRefused, inCleanTransaction, loadFixtures, resetRole, type Fixtures } from './helpers';

/**
 * Tests of designating reviewers and curators (migration 0007).
 * app.set_member_rights is the only way to change can_review and can_curate.
 * These tests prove who can call it, on whom, and that every change leaves a
 * trace. Every test is rolled back.
 */

const SET = 'select app.set_member_rights($1, $2, $3, $4) as changed';
const CREATE_CONCEPT = "select * from app.create_concept($1, 'concept', $2, 'A summary long enough to be accepted by the validation.', '{}', 'workspace')";
const NOT_FOUND = ['P0002'];
const NOT_A_MANAGER = ['42501'];
const INVALID = ['22023'];

let admin: pg.Client;
let f: Fixtures;

beforeAll(async () => {
  admin = await connect('admin');
  f = await loadFixtures(admin);
});

afterAll(async () => {
  await admin?.end();
});

const as = async (userId: string | null) => {
  await resetRole(admin);
  await become(admin, userId);
};
const flags = async (workspace: string, user: string) => {
  await resetRole(admin);
  const { rows } = await admin.query<{ can_review: boolean; can_curate: boolean }>(
    'select can_review, can_curate from public.workspace_memberships where workspace_id = $1 and user_id = $2',
    [workspace, user],
  );
  return rows[0];
};
const rightsEvents = async () => {
  await resetRole(admin);
  const { rows } = await admin.query<{ actor_id: string; target_id: string; metadata: Record<string, unknown> }>(
    "select actor_id, target_id, metadata from public.audit_events where action = 'members.rights_changed' order by id",
  );
  return rows;
};

describe('designating reviewers and curators', () => {
  it('lets the PI designate a member, which takes effect at once and is recorded', async () => {
    await inCleanTransaction(admin, async () => {
      const { north } = f.workspaces;
      await as(f.users.northStudent);
      await expectRefused(admin, CREATE_CONCEPT, [north, 'Rights test concept one'], ['42501']);

      await as(f.users.northPi);
      expect((await admin.query(SET, [north, f.users.northStudent, true, true])).rows[0].changed).toBe(true);

      await as(f.users.northStudent);
      expect((await admin.query('select app.can_review($1) as r, app.can_curate($1) as c', [north])).rows[0]).toEqual({ r: true, c: true });
      expect((await admin.query(CREATE_CONCEPT, [north, 'Rights test concept one'])).rowCount).toBe(1);

      const events = await rightsEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        actor_id: f.users.northPi,
        target_id: f.users.northStudent,
        metadata: { can_review: { from: false, to: true }, can_curate: { from: false, to: true }, self: false },
      });
    });
  });

  it('does nothing and records nothing when the rights are already as asked', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      expect((await admin.query(SET, [f.workspaces.north, f.users.northStudent, false, false])).rows[0].changed).toBe(false);
      expect(await rightsEvents()).toHaveLength(0);
    });
  });

  it('takes a right away again, with immediate effect', async () => {
    await inCleanTransaction(admin, async () => {
      const { north } = f.workspaces;
      await as(f.users.northPi);
      await admin.query(SET, [north, f.users.northStudent, false, true]);
      await admin.query(SET, [north, f.users.northStudent, false, false]);
      await as(f.users.northStudent);
      await expectRefused(admin, CREATE_CONCEPT, [north, 'Rights test concept two'], ['42501']);
      expect(await rightsEvents()).toHaveLength(2);
    });
  });

  it('lets the owner designate, including themselves, and marks that in the record', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northOwner);
      expect((await admin.query(SET, [f.workspaces.north, f.users.northOwner, true, false])).rows[0].changed).toBe(true);
      expect(await flags(f.workspaces.north, f.users.northOwner)).toEqual({ can_review: true, can_curate: false });
      expect((await rightsEvents())[0]!.metadata).toMatchObject({ self: true });
    });
  });

  it('refuses members, guests, outsiders and signed-out callers', async () => {
    await inCleanTransaction(admin, async () => {
      const { north } = f.workspaces;
      const target = [north, f.users.northStudent, true, true];
      await as(f.users.northStudent);
      await expectRefused(admin, SET, target, NOT_A_MANAGER);
      // A guest and an outsider cannot even learn who the members are.
      await as(f.users.visitor);
      await expectRefused(admin, SET, target, NOT_FOUND);
      await as(f.users.harborPi);
      await expectRefused(admin, SET, target, NOT_FOUND);
      await as(null);
      await expectRefused(admin, SET, target, ['28000']);
      expect(await flags(north, f.users.northStudent)).toEqual({ can_review: false, can_curate: false });
      expect(await rightsEvents()).toHaveLength(0);
    });
  });

  it('does not let the PI of one workspace change rights in another', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      await expectRefused(admin, SET, [f.workspaces.harbor, f.users.harborStudent, true, true], NOT_FOUND);
      // Naming their own workspace with a person who is not in it does not work either.
      await expectRefused(admin, SET, [f.workspaces.north, f.users.harborStudent, true, true], NOT_FOUND);
      expect(await flags(f.workspaces.harbor, f.users.harborStudent)).toEqual({ can_review: false, can_curate: false });
    });
  });

  it('refuses guests, the PI and incomplete requests as targets', async () => {
    await inCleanTransaction(admin, async () => {
      const { north } = f.workspaces;
      await as(f.users.northPi);
      await expectRefused(admin, SET, [north, f.users.visitor, true, false], INVALID);
      await expectRefused(admin, SET, [north, f.users.northPi, false, false], INVALID);
      await expectRefused(admin, SET, [north, f.users.northStudent, null, true], INVALID);
      expect(await flags(north, f.users.visitor)).toEqual({ can_review: false, can_curate: false });
    });
  });

  it('leaves membership rows read-only for application users', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      await expectRefused(
        admin,
        'update public.workspace_memberships set can_review = true where workspace_id = $1 and user_id = $2',
        [f.workspaces.north, f.users.northStudent],
        ['42501'],
      );
      await expectRefused(
        admin,
        "update public.workspace_memberships set role = 'pi' where workspace_id = $1 and user_id = $2",
        [f.workspaces.north, f.users.northPi],
        ['42501'],
      );
      expect(await flags(f.workspaces.north, f.users.northStudent)).toEqual({ can_review: false, can_curate: false });
    });
  });
});
