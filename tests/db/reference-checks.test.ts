import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  become,
  connect,
  count,
  expectRefused,
  inCleanTransaction,
  inRolledBackTransaction,
  loadFixtures,
  resetRole,
  type Fixtures,
} from './helpers';

/**
 * Tests of citation checks (migration 0004). The state of a citation changes
 * only through app.check_reference(); these tests prove who can call it, on
 * which citations, and what each reader can see. Every test is rolled back.
 */

const CHECK = 'select * from app.check_reference($1, $2, $3::public.reference_check_outcome, $4)';
const NOT_FOUND = ['P0002'];
const NOT_A_REVIEWER = ['42501'];
const SAME_STATE = ['RA409'];
const DFT_REF = 'kohn-sham-1965';
const SHARED_REF = 'python-tutorial';

let admin: pg.Client;
let app: pg.Client;
let f: Fixtures;

beforeAll(async () => {
  admin = await connect('admin');
  app = await connect('app');
  f = await loadFixtures(admin);
});

afterAll(async () => {
  await admin?.end();
  await app?.end();
});

// Tests that act as signed-in users run on the admin connection after `become`,
// starting from the seed state (see inCleanTransaction).
const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);
const asApp = (fn: () => Promise<void>) => inRolledBackTransaction(app, fn);

const stateOf = async (lessonId: string, referenceId: string) =>
  (await admin.query<{ outcome: string; note: string; checker_id: string }>(
    'select outcome, note, checker_id from public.reference_check_state where lesson_id = $1 and reference_id = $2',
    [lessonId, referenceId],
  )).rows[0] ?? null;

describe('recording a citation check', () => {
  it('lets the PI confirm a citation and records who, when and for which version', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const { rows } = await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '  Compared with the journal page.  ']);
      expect(rows[0]).toMatchObject({
        workspace_id: f.workspaces.north,
        lesson_id: f.lessons.northDft,
        lesson_version: 1,
        reference_id: DFT_REF,
        outcome: 'confirmed',
        note: 'Compared with the journal page.',
        checker_id: f.users.northPi,
        self_check: true,
      });
      expect(rows[0].created_at).toBeInstanceOf(Date);
      expect(await stateOf(f.lessons.northDft, DFT_REF)).toMatchObject({ outcome: 'confirmed', checker_id: f.users.northPi });
      // Other citations of the same lesson are untouched.
      expect(await stateOf(f.lessons.northDft, 'pbe-1996')).toBeNull();
    });
  });

  it('keeps the latest outcome as the state and the rest as history', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'problem', 'The page range is wrong.']);
      expect(await stateOf(f.lessons.northDft, DFT_REF)).toMatchObject({ outcome: 'problem', note: 'The page range is wrong.' });
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'withdrawn', 'Reported on the wrong citation.']);
      // Withdrawn means unchecked again: no current state, three history rows.
      expect(await stateOf(f.lessons.northDft, DFT_REF)).toBeNull();
      expect(await count(admin, 'select 1 from public.reference_checks where reference_id = $1', [DFT_REF])).toBe(3);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      expect(await stateOf(f.lessons.northDft, DFT_REF)).toMatchObject({ outcome: 'confirmed' });
    });
  });

  it('does not change the review status of the lesson', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      const lesson = await admin.query('select review_status, reviewed_by from public.lessons where id = $1', [f.lessons.northDft]);
      expect(lesson.rows[0]).toEqual({ review_status: 'draft', reviewed_by: null });
    });
  });

  it('writes an audit event that the workspace owner can read', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await become(admin, f.users.northOwner);
      const events = await admin.query('select action, actor_id, target_type, target_id, metadata from public.audit_events');
      expect(events.rows).toHaveLength(1);
      expect(events.rows[0]).toMatchObject({
        action: 'content.reference_confirmed',
        actor_id: f.users.northPi,
        target_type: 'lesson_reference',
        target_id: f.lessons.northDft,
      });
      expect(events.rows[0].metadata).toMatchObject({ reference_id: DFT_REF, lesson_version: 1 });
    });
  });

  it('lets a designated reviewer check a citation as someone who did not write the lesson', async () => {
    await asAdmin(async () => {
      await admin.query('update public.workspace_memberships set can_review = true where workspace_id = $1 and user_id = $2', [
        f.workspaces.north,
        f.users.northStudent,
      ]);
      await become(admin, f.users.northStudent);
      const { rows } = await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      expect(rows[0]).toMatchObject({ checker_id: f.users.northStudent, self_check: false });
    });
  });
});

describe('who may not check citations', () => {
  it('refuses members, the owner and guests, and records nothing', async () => {
    await asAdmin(async () => {
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], NOT_A_REVIEWER);
        await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'problem', 'Looks wrong.'], NOT_A_REVIEWER);
      }
      // The guest can read this lesson, and still cannot check its citations.
      await become(admin, f.users.visitor);
      await expectRefused(admin, CHECK, [f.lessons.northGuestShared, SHARED_REF, 'confirmed', ''], NOT_A_REVIEWER);
      await resetRole(admin);
      expect(await count(admin, 'select 1 from public.reference_checks')).toBe(0);
    });
  });

  it('reports a lesson the caller cannot read as not found, even to a PI', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.harborPi);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], NOT_FOUND);
      await become(admin, f.users.visitor);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], NOT_FOUND);
      await become(admin, f.users.northPi);
      await expectRefused(admin, CHECK, ['00000000-0000-4000-8000-000000000000', DFT_REF, 'confirmed', ''], NOT_FOUND);
    });
  });

  it('refuses a caller without an identity, the login role and the credential role', async () => {
    await asAdmin(async () => {
      await become(admin, null);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], ['28000']);
    });
    await asApp(async () => {
      await expectRefused(app, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], ['42501']);
      await app.query('set local role atlas_auth');
      await expectRefused(app, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], ['42501']);
    });
  });
});

describe('what can be checked', () => {
  it('accepts only citations that exist in the current version of that lesson', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, CHECK, [f.lessons.northDft, 'no-such-reference', 'confirmed', ''], NOT_FOUND);
      // A real citation id, but of another lesson.
      await expectRefused(admin, CHECK, [f.lessons.northDft, 'gillespie-1976', 'confirmed', ''], NOT_FOUND);
      await expectRefused(admin, CHECK, [f.lessons.northKmc, DFT_REF, 'confirmed', ''], NOT_FOUND);
    });
  });

  it('requires a description for a problem and limits the note length', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'problem', ''], ['22023']);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'problem', '   '], ['22023']);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', 'x'.repeat(2001)], ['22001']);
    });
  });

  it('refuses an outcome that would not change the state', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'withdrawn', ''], SAME_STATE);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', ''], SAME_STATE);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'withdrawn', '']);
      await expectRefused(admin, CHECK, [f.lessons.northDft, DFT_REF, 'withdrawn', ''], SAME_STATE);
    });
  });
});

describe('there is no other way to change a citation check', () => {
  it('refuses direct writes, even for a reviewer', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(
        admin,
        `insert into public.reference_checks (workspace_id, lesson_id, lesson_version, reference_id, outcome, checker_id)
         values ($1, $2, 1, $3, 'confirmed', $4)`,
        [f.workspaces.north, f.lessons.northDft, DFT_REF, f.users.northOwner],
        ['42501'],
      );
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await expectRefused(admin, "update public.reference_checks set outcome = 'problem', note = 'x'", [], ['42501']);
      await expectRefused(admin, 'delete from public.reference_checks', [], ['42501']);
      // The state view is read-only: no privilege, and not an updatable view either.
      await expectRefused(admin, 'insert into public.reference_check_state (workspace_id) values ($1)', [f.workspaces.north], ['42501', '55000']);
    });
  });

  it('keeps the history immutable and tied to real lessons, even for the schema owner', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await resetRole(admin);
      await expectRefused(admin, "update public.reference_checks set note = 'edited'", [], ['23001']);
      // A check cannot point at a lesson of another workspace, a missing version, or omit the problem description.
      const insert = `insert into public.reference_checks (workspace_id, lesson_id, lesson_version, reference_id, outcome, note, checker_id)
                      values ($1, $2, $3, 'some-reference', $4::public.reference_check_outcome, $5, $6)`;
      await expectRefused(admin, insert, [f.workspaces.harbor, f.lessons.northDft, 1, 'confirmed', '', f.users.northPi], ['23503']);
      await expectRefused(admin, insert, [f.workspaces.north, f.lessons.northDft, 99, 'confirmed', '', f.users.northPi], ['23503']);
      await expectRefused(admin, insert, [f.workspaces.north, f.lessons.northDft, 1, 'problem', ' ', f.users.northPi], ['23514']);
    });
  });
});

describe('who can read citation checks', () => {
  it('shows them to everyone who can read the lesson, and to nobody else', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'problem', 'Volume number is wrong.']);
      await admin.query(CHECK, [f.lessons.northGuestShared, SHARED_REF, 'confirmed', '']);

      const seenBy = async (user: string) => {
        await become(admin, user);
        const rows = await admin.query<{ reference_id: string }>('select reference_id from public.reference_check_state order by reference_id');
        return rows.rows.map((r) => r.reference_id);
      };
      expect(await seenBy(f.users.northStudent)).toEqual([DFT_REF, SHARED_REF]);
      expect(await seenBy(f.users.northOwner)).toEqual([DFT_REF, SHARED_REF]);
      // The guest reads only the lesson shared with guests, so only its citation checks.
      expect(await seenBy(f.users.visitor)).toEqual([SHARED_REF]);
      expect(await seenBy(f.users.harborPi)).toEqual([]);

      await become(admin, null);
      expect(await count(admin, 'select 1 from public.reference_checks')).toBe(0);
      expect(await count(admin, 'select 1 from public.reference_check_state')).toBe(0);
    });
  });

  it('hides the checker’s name from guests through the member-directory rule', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northGuestShared, SHARED_REF, 'confirmed', '']);
      const nameSeenBy = async (user: string) => {
        await become(admin, user);
        const { rows } = await admin.query<{ display_name: string | null }>(
          `select p.display_name from public.reference_check_state s
           left join public.profiles p on p.id = s.checker_id where s.reference_id = $1`,
          [SHARED_REF],
        );
        return rows[0]?.display_name;
      };
      expect(await nameSeenBy(f.users.northStudent)).toBe('Dr. Alex Rivera (demo PI)');
      expect(await nameSeenBy(f.users.visitor)).toBeNull();
    });
  });

  it('stops showing checks to a member whose membership is suspended', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(CHECK, [f.lessons.northDft, DFT_REF, 'confirmed', '']);
      await resetRole(admin);
      await admin.query("update public.workspace_memberships set status = 'suspended' where workspace_id = $1 and user_id = $2", [
        f.workspaces.north,
        f.users.northStudent,
      ]);
      await become(admin, f.users.northStudent);
      expect(await count(admin, 'select 1 from public.reference_check_state')).toBe(0);
    });
  });
});
