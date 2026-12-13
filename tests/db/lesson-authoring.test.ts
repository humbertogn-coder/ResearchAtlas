import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lessonBodySchema } from '@research-atlas/domain';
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
 * Tests of lesson authoring (migration 0006). Lessons change only through
 * app.create_lesson, app.publish_lesson_version and app.delete_lesson. Every
 * test is rolled back.
 */

const CREATE = 'select * from app.create_lesson($1, $2, $3, $4, $5, $6, $7, $8::public.access_level, $9, $10::jsonb)';
const PUBLISH = 'select * from app.publish_lesson_version($1, $2, $3, $4, $5, $6, $7, $8::public.access_level, $9, $10::jsonb, $11)';
const DELETE = 'select app.delete_lesson($1)';
const NOT_FOUND = ['P0002'];
const NOT_A_CURATOR = ['42501'];
const INVALID = ['22023'];
const CONFLICT = ['RA409'];

const BODY = {
  objectives: ['  Explain umbrella sampling.  '],
  assumptions: [],
  concept: 'Concept text.',
  theory: 'Theory text.',
  code: 'Code text.',
  example: 'Example text.',
  references: [{ id: 'torrie-1977', citation: 'A placeholder citation for the test (1977).', doi: null, url: null }],
};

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

const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);
const asApp = (fn: () => Promise<void>) => inRolledBackTransaction(app, fn);

const createArgs = (overrides: Record<number, unknown> = {}) => {
  const args: unknown[] = [f.workspaces.north, f.entities.northDft, 'Umbrella sampling in practice', 'A summary.', 'intermediate', 20, null, 'workspace', 'CC BY 4.0', JSON.stringify(BODY)];
  for (const [index, value] of Object.entries(overrides)) args[Number(index)] = value;
  return args;
};
const publishArgs = (lessonId: string, version: number, overrides: Record<number, unknown> = {}) => {
  const args: unknown[] = [lessonId, version, 'Umbrella sampling in practice', 'A summary.', 'intermediate', 20, null, 'workspace', 'CC BY 4.0', JSON.stringify(BODY), ''];
  for (const [index, value] of Object.entries(overrides)) args[Number(index)] = value;
  return args;
};
const create = async () => (await admin.query(CREATE, createArgs())).rows[0];
const currentBody = async (lessonId: string) =>
  (await admin.query('select v.body, v.version, v.change_note, v.created_by from public.lesson_versions v join public.lessons l on l.id = v.lesson_id and l.current_version = v.version where l.id = $1', [lessonId])).rows[0];

describe('creating a lesson', () => {
  it('lets the PI add a draft lesson with version 1, a normalized body and an audit event', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      expect(row).toMatchObject({
        workspace_id: f.workspaces.north,
        slug: 'umbrella-sampling-in-practice',
        title: 'Umbrella sampling in practice',
        concept_id: f.entities.northDft,
        level: 'intermediate',
        estimated_minutes: 20,
        widget_key: null,
        access: 'workspace',
        review_status: 'draft',
        origin: 'curated',
        is_demo: true,
        current_version: 1,
        created_by: f.users.northPi,
        reviewed_by: null,
      });
      const version = await currentBody(row.id);
      expect(version).toMatchObject({ version: 1, change_note: '', created_by: f.users.northPi });
      expect(version.body.objectives).toEqual(['Explain umbrella sampling.']);
      expect(lessonBodySchema.safeParse(version.body).success).toBe(true);
      expect((await admin.query(CREATE, createArgs())).rows[0].slug).toBe('umbrella-sampling-in-practice-2');
      await become(admin, f.users.northOwner);
      const events = await admin.query("select action, actor_id from public.audit_events where action like 'content.lesson%'");
      expect(events.rows[0]).toEqual({ action: 'content.lesson_created', actor_id: f.users.northPi });
    });
  });

  it('stores only the known fields of the body, so a citation cannot arrive already checked', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const sneaky = { ...BODY, extra: 'ignored', references: [{ ...BODY.references[0], verification: 'verified', checkedBy: 'someone' }] };
      const row = (await admin.query(CREATE, createArgs({ 9: JSON.stringify(sneaky) }))).rows[0];
      const { body } = await currentBody(row.id);
      expect(Object.keys(body).sort()).toEqual(['assumptions', 'code', 'concept', 'example', 'objectives', 'references', 'theory']);
      expect(body.references).toEqual([{ id: 'torrie-1977', citation: 'A placeholder citation for the test (1977).', doi: null, url: null }]);
      expect(await count(admin, 'select 1 from public.reference_check_state where lesson_id = $1', [row.id])).toBe(0);
    });
  });

  it('refuses members, the owner, guests and outsiders', async () => {
    await asAdmin(async () => {
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, CREATE, createArgs(), NOT_A_CURATOR);
      }
      // The guest cannot read this concept; a guest-visible concept still gives no right to write.
      await become(admin, f.users.visitor);
      await expectRefused(admin, CREATE, createArgs(), NOT_FOUND);
      await expectRefused(admin, CREATE, createArgs({ 1: f.entities.northPython }), NOT_A_CURATOR);
      await become(admin, f.users.harborPi);
      await expectRefused(admin, CREATE, createArgs(), NOT_FOUND);
      await become(admin, null);
      await expectRefused(admin, CREATE, createArgs(), ['28000']);
      await resetRole(admin);
      expect(await count(admin, "select 1 from public.lessons where title = 'Umbrella sampling in practice'")).toBe(0);
    });
  });

  it('validates the fields, the body and the concept', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const body = (change: Record<string, unknown>) => ({ 9: JSON.stringify({ ...BODY, ...change }) });
      const reference = (change: Record<string, unknown>) => body({ references: [{ ...BODY.references[0], ...change }] });
      for (const overrides of [
        { 2: '  ' },
        { 3: 'x'.repeat(1001) },
        { 4: 'expert' },
        { 5: 0 },
        { 5: 601 },
        { 6: 'Not A Key' },
        { 7: 'personal' },
        { 8: ' ' },
        body({ theory: '   ' }),
        body({ concept: 42 }),
        body({ objectives: [] }),
        body({ objectives: 'not a list' }),
        body({ assumptions: Array(13).fill('a') }),
        body({ references: 'none' }),
        body({ references: [BODY.references[0], BODY.references[0]] }),
        reference({ id: 'Bad Id' }),
        reference({ citation: ' ' }),
        reference({ doi: 'doi:10.1/x' }),
        reference({ url: 'http://insecure.example/page' }),
        reference({ url: 'javascript:alert(1)' }),
        { 9: JSON.stringify('a string') },
        // A guest-shared lesson needs a guest-shared concept.
        { 7: 'guest_shared' },
      ]) {
        await expectRefused(admin, CREATE, createArgs(overrides), INVALID);
      }
      await expectRefused(admin, CREATE, createArgs({ 1: f.entities.harborMd }), NOT_FOUND);
      await expectRefused(admin, CREATE, createArgs({ 0: f.workspaces.harbor }), NOT_FOUND);
      await admin.query(CREATE, createArgs({ 1: f.entities.northPython, 7: 'guest_shared' }));
    });
  });
});

describe('publishing a new version', () => {
  it('keeps the old version, returns a reviewed lesson to draft and starts with unchecked citations', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query("select app.review_content('lesson', $1, 'approved', '')", [f.lessons.northDft]);
      await admin.query("select app.check_reference($1, 'kohn-sham-1965', 'confirmed', '')", [f.lessons.northDft]);
      const before = await currentBody(f.lessons.northDft);
      const edited = { ...before.body, theory: `${before.body.theory}\n\nAn added paragraph.` };

      const { rows } = await admin.query(PUBLISH, [
        f.lessons.northDft, 1, 'DFT basics', 'A new summary.', 'introductory', 40, null, 'workspace', 'CC BY 4.0', JSON.stringify(edited), 'Added a paragraph.',
      ]);
      expect(rows[0]).toMatchObject({
        current_version: 2,
        estimated_minutes: 40,
        summary: 'A new summary.',
        slug: 'dft-basics',
        review_status: 'draft',
        reviewed_by: null,
        reviewed_at: null,
        reviewed_version: null,
      });
      const versions = await admin.query('select version, change_note, created_by from public.lesson_versions where lesson_id = $1 order by version', [f.lessons.northDft]);
      expect(versions.rows).toEqual([
        { version: 1, change_note: '', created_by: before.created_by },
        { version: 2, change_note: 'Added a paragraph.', created_by: f.users.northPi },
      ]);
      expect((await currentBody(f.lessons.northDft)).body.theory).toContain('An added paragraph.');
      // The check recorded for version 1 stays in the history but does not apply to version 2.
      expect(await count(admin, 'select 1 from public.reference_check_state where lesson_id = $1 and lesson_version = 1', [f.lessons.northDft])).toBe(1);
      expect(await count(admin, 'select 1 from public.reference_check_state where lesson_id = $1 and lesson_version = 2', [f.lessons.northDft])).toBe(0);
      await admin.query("select app.check_reference($1, 'kohn-sham-1965', 'confirmed', '')", [f.lessons.northDft]);
      expect(await count(admin, 'select 1 from public.reference_check_state where lesson_id = $1 and lesson_version = 2', [f.lessons.northDft])).toBe(1);
    });
  });

  it('refuses a version based on a stale one, and treats an unchanged lesson as no new version', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      const unchanged = (await admin.query(PUBLISH, publishArgs(row.id, 1))).rows[0];
      expect(unchanged.current_version).toBe(1);
      await admin.query(PUBLISH, publishArgs(row.id, 1, { 2: 'First edit' }));
      await expectRefused(admin, PUBLISH, publishArgs(row.id, 1, { 2: 'Second edit from the old page' }), CONFLICT);
      expect((await admin.query('select title, current_version from public.lessons where id = $1', [row.id])).rows[0]).toEqual({ title: 'First edit', current_version: 2 });
    });
  });

  it('keeps a learner’s progress, with the version they worked on', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await admin.query(
        "insert into public.lesson_progress (lesson_id, workspace_id, user_id, status, lesson_version, completed_at) values ($1, $2, $3, 'completed', 1, now())",
        [f.lessons.northDft, f.workspaces.north, f.users.northStudent],
      );
      await become(admin, f.users.northPi);
      const before = await currentBody(f.lessons.northDft);
      await admin.query(PUBLISH, publishArgs(f.lessons.northDft, 1, { 2: 'DFT basics, revised', 9: JSON.stringify(before.body) }));
      await become(admin, f.users.northStudent);
      const progress = await admin.query('select status, lesson_version from public.lesson_progress where lesson_id = $1', [f.lessons.northDft]);
      expect(progress.rows).toEqual([{ status: 'completed', lesson_version: 1 }]);
    });
  });

  it('refuses non-curators, unreadable lessons and invalid input', async () => {
    await asAdmin(async () => {
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 2: 'Changed' }), NOT_A_CURATOR);
      }
      await become(admin, f.users.visitor);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 2: 'Changed' }), NOT_FOUND);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northGuestShared, 1, { 2: 'Changed' }), NOT_A_CURATOR);
      await become(admin, f.users.harborPi);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 2: 'Changed' }), NOT_FOUND);
      await become(admin, f.users.northPi);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 2: ' ' }), INVALID);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 10: 'n'.repeat(501) }), INVALID);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.northDft, 1, { 7: 'guest_shared' }), INVALID);
      await expectRefused(admin, PUBLISH, publishArgs(f.lessons.harborMd, 1, { 2: 'Changed' }), NOT_FOUND);
      await resetRole(admin);
      expect((await admin.query('select current_version, title from public.lessons where id = $1', [f.lessons.northDft])).rows[0]).toEqual({ current_version: 1, title: 'DFT basics' });
    });
  });
});

describe('deleting a lesson', () => {
  it('removes a draft lesson with its versions, checks and progress, and keeps an audit record', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      await admin.query("select app.check_reference($1, 'torrie-1977', 'confirmed', '')", [row.id]);
      await admin.query(DELETE, [row.id]);
      await resetRole(admin);
      for (const table of ['lessons where id', 'lesson_versions where lesson_id', 'reference_checks where lesson_id']) {
        expect(await count(admin, `select 1 from public.${table} = $1`, [row.id]), table).toBe(0);
      }
      const event = await admin.query("select metadata from public.audit_events where action = 'content.lesson_deleted'");
      expect(event.rows[0].metadata).toMatchObject({ slug: 'umbrella-sampling-in-practice', versions: 1, progress_records_removed: 0 });
    });
  });

  it('refuses to delete a reviewed lesson or a lesson that is a step of a learning path', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, DELETE, [f.lessons.northDft], CONFLICT);
      const row = await create();
      await admin.query("select app.review_content('lesson', $1, 'approved', '')", [row.id]);
      await expectRefused(admin, DELETE, [row.id], CONFLICT);
      await admin.query("select app.review_content('lesson', $1, 'reopened', '')", [row.id]);
      await admin.query(DELETE, [row.id]);
    });
  });

  it('refuses non-curators and unreadable lessons', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, DELETE, [row.id], NOT_A_CURATOR);
      }
      for (const user of [f.users.visitor, f.users.harborPi]) {
        await become(admin, user);
        await expectRefused(admin, DELETE, [row.id], NOT_FOUND);
      }
    });
  });
});

describe('there is no other way to write lessons', () => {
  it('still refuses direct writes for a curator, and the functions for the login role', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, "update public.lessons set title = 'Direct'", [], ['42501']);
      await expectRefused(admin, 'delete from public.lessons', [], ['42501']);
      await expectRefused(admin, "insert into public.lesson_versions (lesson_id, workspace_id, version, body, content_license) values ($1, $2, 2, '{}', 'x')", [f.lessons.northDft, f.workspaces.north], ['42501']);
      await expectRefused(admin, "update public.lesson_versions set change_note = 'rewritten'", [], ['42501']);
      await resetRole(admin);
      await expectRefused(admin, "update public.lesson_versions set change_note = 'rewritten'", [], ['23001']);
    });
    await asApp(async () => {
      await expectRefused(app, DELETE, [f.lessons.northDft], ['42501']);
      await expectRefused(app, 'select app.validate_lesson_body($1::jsonb)', ['{}'], ['42501']);
    });
  });
});
