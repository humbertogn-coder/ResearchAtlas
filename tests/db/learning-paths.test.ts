import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { become, connect, expectRefused, inCleanTransaction, loadFixtures, resetRole, type Fixtures } from './helpers';

/**
 * Tests of learning path authoring (migration 0008). Paths change only
 * through app.create_learning_path, update_learning_path and
 * delete_learning_path. Every test is rolled back.
 */

const CREATE = 'select * from app.create_learning_path($1, $2, $3, $4::public.access_level, $5::jsonb)';
const UPDATE = 'select * from app.update_learning_path($1, $2, $3, $4, $5::public.access_level, $6::jsonb)';
const DELETE = 'select app.delete_learning_path($1)';
const NOT_FOUND = ['P0002'];
const NOT_A_CURATOR = ['42501'];
const INVALID = ['22023'];
const CONFLICT = ['RA409'];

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
const steps = (...lessons: (string | [string, string])[]) =>
  JSON.stringify(lessons.map((l) => (typeof l === 'string' ? { lessonId: l } : { lessonId: l[0], note: l[1] })));
const storedSteps = async (path: string) => {
  await resetRole(admin);
  return (await admin.query<{ lesson_id: string; position: number; note: string }>(
    'select lesson_id, position, note from public.path_steps where path_id = $1 order by position',
    [path],
  )).rows;
};
const events = async (action: string) => {
  await resetRole(admin);
  return (await admin.query('select actor_id, metadata from public.audit_events where action = $1 order by id', [action])).rows;
};

describe('writing learning paths', () => {
  it('lets a curator create a path with ordered steps, as a draft, with an audit event', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      const { rows } = await admin.query(CREATE, [
        f.workspaces.north,
        '  Kinetics in two steps  ',
        'From electronic structure to rates.',
        'workspace',
        steps([f.lessons.northDft, 'Start with the energies.'], f.lessons.northKmc),
      ]);
      expect(rows[0]).toMatchObject({ slug: 'kinetics-in-two-steps', title: 'Kinetics in two steps', review_status: 'draft', version: 1, is_demo: true });
      expect(await storedSteps(rows[0].id)).toEqual([
        { lesson_id: f.lessons.northDft, position: 1, note: 'Start with the energies.' },
        { lesson_id: f.lessons.northKmc, position: 2, note: '' },
      ]);
      const created = await events('content.path_created');
      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject({ actor_id: f.users.northPi, metadata: { steps: 2 } });

      // A second path with the same title gets its own slug.
      await as(f.users.northPi);
      const again = await admin.query(CREATE, [f.workspaces.north, 'Kinetics in two steps', '', 'workspace', steps(f.lessons.northDft)]);
      expect(again.rows[0].slug).toBe('kinetics-in-two-steps-2');
    });
  });

  it('replaces the steps on update, bumps the version and refuses a stale version', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      const path = (await admin.query(CREATE, [f.workspaces.north, 'Reordering test path', '', 'workspace', steps(f.lessons.northDft, f.lessons.northKmc)])).rows[0];

      const updated = (
        await admin.query(UPDATE, [path.id, 1, 'Reordering test path', 'Now the other way round.', 'workspace', steps([f.lessons.northKmc, 'Rates first.'], f.lessons.northDft)])
      ).rows[0];
      expect(updated).toMatchObject({ version: 2, description: 'Now the other way round.', slug: path.slug });
      expect((await storedSteps(path.id)).map((s) => s.lesson_id)).toEqual([f.lessons.northKmc, f.lessons.northDft]);

      await as(f.users.northPi);
      await expectRefused(admin, UPDATE, [path.id, 1, 'Stale edit', '', 'workspace', steps(f.lessons.northDft)], CONFLICT);
      // Saving without a change creates no new version and no event.
      const same = (await admin.query(UPDATE, [path.id, 2, 'Reordering test path', 'Now the other way round.', 'workspace', steps([f.lessons.northKmc, 'Rates first.'], f.lessons.northDft)])).rows[0];
      expect(same.version).toBe(2);
      expect(await events('content.path_updated')).toHaveLength(1);
    });
  });

  it('refuses members, guests, outsiders and signed-out callers', async () => {
    await inCleanTransaction(admin, async () => {
      const create = [f.workspaces.north, 'Refused test path', '', 'workspace', steps(f.lessons.northDft)];
      const update = [f.paths.north, 1, 'Changed by someone without the right', '', 'workspace', steps(f.lessons.northDft)];
      await as(f.users.northStudent);
      await expectRefused(admin, CREATE, create, NOT_A_CURATOR);
      await expectRefused(admin, UPDATE, update, NOT_A_CURATOR);
      await expectRefused(admin, DELETE, [f.paths.north], NOT_A_CURATOR);
      await as(f.users.visitor);
      await expectRefused(admin, CREATE, create, NOT_A_CURATOR);
      await expectRefused(admin, DELETE, [f.paths.north], NOT_A_CURATOR);
      await as(f.users.harborPi);
      await expectRefused(admin, CREATE, create, NOT_FOUND);
      await expectRefused(admin, UPDATE, update, NOT_FOUND);
      await expectRefused(admin, DELETE, [f.paths.north], NOT_FOUND);
      await as(null);
      await expectRefused(admin, CREATE, create, ['28000']);
      await resetRole(admin);
      expect((await admin.query('select title from public.learning_paths where id = $1', [f.paths.north])).rows[0].title).not.toMatch(/Changed by/);
    });
  });

  it('keeps lessons of other workspaces out of a path', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      await expectRefused(admin, CREATE, [f.workspaces.north, 'Cross workspace path', '', 'workspace', steps(f.lessons.northDft, f.lessons.harborMd)], INVALID);
      await expectRefused(admin, UPDATE, [f.paths.north, 1, 'Cross workspace path', '', 'workspace', steps(f.lessons.harborMd)], INVALID);
    });
  });

  it('validates the fields and the steps', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      const base = [f.workspaces.north, 'A valid title', '', 'workspace'];
      await expectRefused(admin, CREATE, [f.workspaces.north, 'ab', '', 'workspace', steps(f.lessons.northDft)], INVALID);
      await expectRefused(admin, CREATE, [f.workspaces.north, 'A valid title', 'x'.repeat(1001), 'workspace', steps(f.lessons.northDft)], INVALID);
      await expectRefused(admin, CREATE, [f.workspaces.north, 'A valid title', '', 'personal', steps(f.lessons.northDft)], INVALID);
      await expectRefused(admin, CREATE, [...base, '[]'], INVALID);
      await expectRefused(admin, CREATE, [...base, '{"lessonId": "x"}'], INVALID);
      await expectRefused(admin, CREATE, [...base, '[{"lessonId": "not-a-uuid"}]'], INVALID);
      await expectRefused(admin, CREATE, [...base, '[{"note": "no lesson"}]'], INVALID);
      await expectRefused(admin, CREATE, [...base, steps(f.lessons.northDft, f.lessons.northDft)], INVALID);
      await expectRefused(admin, CREATE, [...base, steps([f.lessons.northDft, 'n'.repeat(301)])], INVALID);
      await expectRefused(admin, CREATE, [...base, JSON.stringify([{ lessonId: f.lessons.northDft, note: 5 }])], INVALID);
      await expectRefused(admin, CREATE, [...base, steps('00000000-0000-4000-8000-000000000000')], INVALID);
    });
  });

  it('lets a path be shared with guests only when every lesson is', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      await expectRefused(admin, CREATE, [f.workspaces.north, 'Guest path with a hole', '', 'guest_shared', steps(f.lessons.northGuestShared, f.lessons.northDft)], INVALID);
      const path = (await admin.query(CREATE, [f.workspaces.north, 'Guest path', '', 'guest_shared', steps(f.lessons.northGuestShared)])).rows[0];
      await as(f.users.visitor);
      expect((await admin.query('select 1 from public.learning_paths where id = $1', [path.id])).rowCount).toBe(1);
      expect((await admin.query('select 1 from public.path_steps where path_id = $1', [path.id])).rowCount).toBe(1);
    });
  });

  it('deletes a path without touching its lessons or learners’ progress', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northStudent);
      await admin.query(
        "insert into public.lesson_progress (lesson_id, workspace_id, user_id, status, lesson_version, started_at) values ($1, $2, $3, 'in_progress', 1, now())",
        [f.lessons.northDft, f.workspaces.north, f.users.northStudent],
      );
      await as(f.users.northPi);
      await admin.query(DELETE, [f.paths.north]);
      await resetRole(admin);
      expect((await admin.query('select 1 from public.learning_paths where id = $1', [f.paths.north])).rowCount).toBe(0);
      expect((await admin.query('select 1 from public.path_steps where path_id = $1', [f.paths.north])).rowCount).toBe(0);
      expect((await admin.query('select 1 from public.lessons where id = $1', [f.lessons.northDft])).rowCount).toBe(1);
      expect((await admin.query('select 1 from public.lesson_progress where lesson_id = $1', [f.lessons.northDft])).rowCount).toBe(1);
      const deleted = await events('content.path_deleted');
      expect(deleted).toHaveLength(1);
      expect((deleted[0].metadata as { steps: unknown[] }).steps.length).toBeGreaterThan(0);
    });
  });

  it('leaves the tables read-only for application users', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northPi);
      await expectRefused(admin, "update public.learning_paths set title = 'Direct edit' where id = $1", [f.paths.north], ['42501']);
      await expectRefused(admin, 'delete from public.path_steps where path_id = $1', [f.paths.north], ['42501']);
      await expectRefused(
        admin,
        "insert into public.path_steps (path_id, workspace_id, lesson_id, position) values ($1, $2, $3, 99)",
        [f.paths.north, f.workspaces.north, f.lessons.northKmc],
        ['42501'],
      );
    });
  });
});
