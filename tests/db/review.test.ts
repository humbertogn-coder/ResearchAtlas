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
 * Tests of the content review workflow (migration 0003). The only way to
 * change a review status is app.review_content(); these tests prove who can
 * call it, on what, and that no other path exists. Every test is rolled back.
 */

const REVIEW = 'select * from app.review_content($1::public.review_target, $2, $3::public.review_decision, $4)';
const NOT_FOUND = ['P0002'];
const NOT_A_REVIEWER = ['42501'];
const WRONG_STATE = ['RA409'];

let admin: pg.Client;
let app: pg.Client;
let f: Fixtures;
let sharedEdge: string;
let workspaceEdge: string;

beforeAll(async () => {
  admin = await connect('admin');
  app = await connect('app');
  f = await loadFixtures(admin);
  const edge = async (access: string) =>
    (await admin.query<{ id: string }>(
      'select id from public.relationships where workspace_id = $1 and access = $2::public.access_level order by id limit 1',
      [f.workspaces.north, access],
    )).rows[0]!.id;
  sharedEdge = await edge('guest_shared');
  workspaceEdge = await edge('workspace');
});

afterAll(async () => {
  await admin?.end();
  await app?.end();
});

// Tests about the web app's own login role use the same connection the app uses.
const asApp = (fn: () => Promise<void>) => inRolledBackTransaction(app, fn);
// Tests that act as signed-in users run on the admin connection after `become`,
// starting from the seed state (see inCleanTransaction).
const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);
const statusOf = async (client: pg.Client, table: string, id: string) =>
  (await client.query<{ review_status: string; reviewed_by: string | null; reviewed_at: Date | null }>(
    `select review_status, reviewed_by, reviewed_at from public.${table} where id = $1`,
    [id],
  )).rows[0];

describe('recording a review', () => {
  it('lets the PI approve a concept and records who, when and that it was a self-review', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const { rows } = await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '  Checked against the group notes.  ']);
      expect(rows[0]).toMatchObject({
        workspace_id: f.workspaces.north,
        target_type: 'entity',
        target_id: f.entities.northDft,
        decision: 'approved',
        resulting_status: 'reviewed',
        lesson_version: null,
        note: 'Checked against the group notes.',
        reviewer_id: f.users.northPi,
        // The seed lists the PI as the curator of the demo content.
        self_review: true,
      });
      const after = await statusOf(admin, 'entities', f.entities.northDft);
      expect(after).toMatchObject({ review_status: 'reviewed', reviewed_by: f.users.northPi });
      expect(after?.reviewed_at).toBeInstanceOf(Date);
    });
  });

  it('ties a lesson review to the version that was reviewed', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const { rows } = await admin.query(REVIEW, ['lesson', f.lessons.northKmc, 'approved', '']);
      expect(rows[0]).toMatchObject({ target_type: 'lesson', lesson_version: 1, resulting_status: 'reviewed' });
      const lesson = await admin.query('select review_status, reviewed_by, reviewed_version from public.lessons where id = $1', [f.lessons.northKmc]);
      expect(lesson.rows[0]).toEqual({ review_status: 'reviewed', reviewed_by: f.users.northPi, reviewed_version: 1 });
    });
  });

  it('lets the PI approve a link between two concepts', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(REVIEW, ['relationship', workspaceEdge, 'approved', '']);
      expect(await statusOf(admin, 'relationships', workspaceEdge)).toMatchObject({ review_status: 'reviewed', reviewed_by: f.users.northPi });
    });
  });

  it('reopens a reviewed record and clears the reviewer', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      const { rows } = await admin.query(REVIEW, ['entity', f.entities.northDft, 'reopened', 'Summary needs a correction.']);
      expect(rows[0]).toMatchObject({ decision: 'reopened', resulting_status: 'draft' });
      expect(await statusOf(admin, 'entities', f.entities.northDft)).toEqual({ review_status: 'draft', reviewed_by: null, reviewed_at: null });
      expect(await count(admin, 'select 1 from public.review_decisions where target_id = $1', [f.entities.northDft])).toBe(2);
    });
  });

  it('writes an audit event that the workspace owner can read', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      await become(admin, f.users.northOwner);
      const events = await admin.query('select action, actor_id, target_type, target_id from public.audit_events');
      expect(events.rows).toEqual([
        { action: 'content.review_approved', actor_id: f.users.northPi, target_type: 'entity', target_id: f.entities.northDft },
      ]);
    });
  });

  it('lets a designated reviewer who is not the PI review, as an independent review', async () => {
    await asAdmin(async () => {
      await admin.query('update public.workspace_memberships set can_review = true where workspace_id = $1 and user_id = $2', [
        f.workspaces.north,
        f.users.northStudent,
      ]);
      await become(admin, f.users.northStudent);
      const { rows } = await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      expect(rows[0]).toMatchObject({ reviewer_id: f.users.northStudent, self_review: false });
    });
  });
});

describe('who may not review', () => {
  it('refuses members, the owner and guests, and changes nothing', async () => {
    await asAdmin(async () => {
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], NOT_A_REVIEWER);
        await expectRefused(admin, REVIEW, ['lesson', f.lessons.northDft, 'approved', ''], NOT_A_REVIEWER);
        await expectRefused(admin, REVIEW, ['relationship', workspaceEdge, 'approved', ''], NOT_A_REVIEWER);
      }
      // A guest can read this concept (it is shared with guests) but cannot review it.
      await become(admin, f.users.visitor);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northPython, 'approved', ''], NOT_A_REVIEWER);
      await expectRefused(admin, REVIEW, ['relationship', sharedEdge, 'approved', ''], NOT_A_REVIEWER);

      await resetRole(admin);
      await become(admin, f.users.northPi);
      expect(await count(admin, "select 1 from public.entities where review_status <> 'draft'")).toBe(0);
      expect(await count(admin, 'select 1 from public.review_decisions')).toBe(0);
    });
  });

  it('refuses a caller without an identity', async () => {
    await asAdmin(async () => {
      await become(admin, null);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], ['28000']);
    });
  });

  it('does not let a guest be designated as a reviewer', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        'update public.workspace_memberships set can_review = true where workspace_id = $1 and user_id = $2',
        [f.workspaces.north, f.users.visitor],
        ['23514'],
      );
    });
  });

  it('ignores a reviewer flag on a suspended membership', async () => {
    await asAdmin(async () => {
      await admin.query(
        "update public.workspace_memberships set status = 'suspended' where workspace_id = $1 and user_id = $2",
        [f.workspaces.north, f.users.northPi],
      );
      await become(admin, f.users.northPi);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], NOT_FOUND);
    });
  });
});

describe('a reviewer cannot review what they cannot read', () => {
  it('reports records of another workspace as not found, even to a PI', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.harborPi);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['lesson', f.lessons.northDft, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['relationship', workspaceEdge, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['entity', '00000000-0000-4000-8000-000000000000', 'approved', ''], NOT_FOUND);
    });
  });

  it('gives a guest the same answer for a hidden record as for a missing one', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.visitor);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['lesson', f.lessons.northDft, 'approved', ''], NOT_FOUND);
    });
  });

  it('keeps project-restricted and personal records out of the PI’s reach', async () => {
    await asAdmin(async () => {
      const insert = async (slug: string, access: string, project: string | null) =>
        (await admin.query<{ id: string }>(
          `insert into public.entities (workspace_id, project_id, type, slug, title, access, created_by)
           values ($1, $2, 'hypothesis', $3, $3, $4::public.access_level, $5) returning id`,
          [f.workspaces.north, project, slug, access, f.users.northStudent],
        )).rows[0]!.id;
      const restricted = await insert('restricted-review-target', 'project', f.projects.northRestricted);
      const personal = await insert('personal-review-target', 'personal', null);
      // An edge that is itself workspace-visible but has a restricted endpoint.
      const edge = (await admin.query<{ id: string }>(
        `insert into public.relationships (workspace_id, source_id, target_id, type, created_by)
         values ($1, $2, $3, 'related_to', $4) returning id`,
        [f.workspaces.north, restricted, f.entities.northDft, f.users.northStudent],
      )).rows[0]!.id;

      await become(admin, f.users.northPi);
      await expectRefused(admin, REVIEW, ['entity', restricted, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['entity', personal, 'approved', ''], NOT_FOUND);
      await expectRefused(admin, REVIEW, ['relationship', edge, 'approved', ''], NOT_FOUND);
    });
  });
});

describe('review decisions follow the status of the record', () => {
  it('refuses to approve twice, to reopen a draft, and an over-long note', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'reopened', ''], WRONG_STATE);
      await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], WRONG_STATE);
      await expectRefused(admin, REVIEW, ['lesson', f.lessons.northDft, 'approved', 'x'.repeat(2001)], ['22001']);
      expect(await count(admin, 'select 1 from public.review_decisions')).toBe(1);
    });
  });

  it('refuses to approve a rejected or superseded record', async () => {
    await asAdmin(async () => {
      await admin.query("update public.entities set review_status = 'superseded' where id = $1", [f.entities.northDft]);
      await become(admin, f.users.northPi);
      await expectRefused(admin, REVIEW, ['entity', f.entities.northDft, 'approved', ''], WRONG_STATE);
    });
  });
});

describe('there is no other way to change a review', () => {
  it('refuses direct writes to the status and to the history, even for a reviewer', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, "update public.entities set review_status = 'reviewed' where id = $1", [f.entities.northDft], ['42501']);
      await expectRefused(admin, "update public.lessons set review_status = 'reviewed', reviewed_by = $1, reviewed_at = now(), reviewed_version = 1", [f.users.northOwner], ['42501']);
      await expectRefused(
        admin,
        `insert into public.review_decisions (workspace_id, target_type, target_id, decision, resulting_status, reviewer_id)
         values ($1, 'entity', $2, 'approved', 'reviewed', $3)`,
        [f.workspaces.north, f.entities.northDft, f.users.northOwner],
        ['42501'],
      );
      await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      await expectRefused(admin, "update public.review_decisions set note = 'edited'", [], ['42501']);
      await expectRefused(admin, 'delete from public.review_decisions', [], ['42501']);
      await expectRefused(admin, 'update public.workspace_memberships set can_review = true', [], ['42501']);
    });
  });

  it('keeps the history immutable, even for the schema owner', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query(REVIEW, ['entity', f.entities.northDft, 'approved', '']);
      await resetRole(admin);
      await expectRefused(admin, "update public.review_decisions set note = 'edited'", [], ['23001']);
    });
  });

  it('does not let the login role or the credential role call the review function', async () => {
    await asApp(async () => {
      await expectRefused(app, REVIEW, ['entity', f.entities.northDft, 'approved', ''], ['42501']);
      await app.query('set local role atlas_auth');
      await expectRefused(app, REVIEW, ['entity', f.entities.northDft, 'approved', ''], ['42501']);
    });
  });
});

describe('who can read the review history', () => {
  it('shows it to full members of the workspace and to nobody else', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      // One decision on a concept shared with guests, one on a workspace-only lesson.
      await admin.query(REVIEW, ['entity', f.entities.northPython, 'approved', 'Internal note for members.']);
      await admin.query(REVIEW, ['lesson', f.lessons.northDft, 'approved', '']);

      const seenBy = async (user: string) => {
        await become(admin, user);
        return count(admin, 'select 1 from public.review_decisions');
      };
      expect(await seenBy(f.users.northStudent)).toBe(2);
      expect(await seenBy(f.users.northOwner)).toBe(2);
      // The guest sees the resulting status on the shared concept, but not the history or its notes.
      expect(await seenBy(f.users.visitor)).toBe(0);
      expect((await statusOf(admin, 'entities', f.entities.northPython))?.review_status).toBe('reviewed');
      expect(await seenBy(f.users.harborPi)).toBe(0);
    });
  });

  it('hides the history of a record from members who cannot read the record', async () => {
    await asAdmin(async () => {
      const restricted = (await admin.query<{ id: string }>(
        `insert into public.entities (workspace_id, project_id, type, slug, title, access, created_by)
         values ($1, $2, 'hypothesis', 'restricted-history', 'Restricted history', 'project', $3) returning id`,
        [f.workspaces.north, f.projects.northRestricted, f.users.northStudent],
      )).rows[0]!.id;
      await admin.query(
        `insert into public.review_decisions (workspace_id, target_type, target_id, decision, resulting_status, reviewer_id)
         values ($1, 'entity', $2, 'approved', 'reviewed', $3)`,
        [f.workspaces.north, restricted, f.users.northStudent],
      );
      await become(admin, f.users.northStudent);
      expect(await count(admin, 'select 1 from public.review_decisions where target_id = $1', [restricted])).toBe(1);
      await become(admin, f.users.northPi);
      expect(await count(admin, 'select 1 from public.review_decisions where target_id = $1', [restricted])).toBe(0);
    });
  });
});
