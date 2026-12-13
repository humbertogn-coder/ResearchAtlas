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
 * Tests of content authoring (migration 0005). Concepts and links change only
 * through app.create_concept, update_concept, delete_concept, create_link and
 * delete_link. These tests prove who can call them, what they refuse, and that
 * every change leaves a trace. Every test is rolled back.
 */

const CREATE = 'select * from app.create_concept($1, $2::public.entity_type, $3, $4, $5::text[], $6::public.access_level)';
const UPDATE =
  'select * from app.update_concept($1, $2, $3::public.entity_type, $4, $5, $6::text[], $7::public.access_level, $8)';
const DELETE = 'select app.delete_concept($1)';
const LINK = 'select * from app.create_link($1, $2, $3, $4::public.relation_type, $5, $6::public.access_level)';
const UNLINK = 'select app.delete_link($1)';
const NOT_FOUND = ['P0002'];
const NOT_A_CURATOR = ['42501'];
const INVALID = ['22023'];
const CONFLICT = ['RA409'];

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

const create = async (title = 'Umbrella sampling', type = 'method') =>
  (await admin.query(CREATE, [f.workspaces.north, type, title, 'Biased sampling along a coordinate.', ['simulation'], 'workspace'])).rows[0];
const entity = async (id: string) => (await admin.query('select * from public.entities where id = $1', [id])).rows[0];

describe('creating a concept', () => {
  it('lets the PI add a draft concept with a generated identifier, version 1 and an audit event', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create('  Umbrella sampling  ');
      expect(row).toMatchObject({
        workspace_id: f.workspaces.north,
        type: 'method',
        slug: 'umbrella-sampling',
        title: 'Umbrella sampling',
        tags: ['simulation'],
        access: 'workspace',
        review_status: 'draft',
        origin: 'curated',
        // A record created in a demo workspace is demo data.
        is_demo: true,
        created_by: f.users.northPi,
        reviewed_by: null,
        version: 1,
      });
      const versions = await admin.query('select version, title, edited_by from public.entity_versions where entity_id = $1', [row.id]);
      expect(versions.rows).toEqual([{ version: 1, title: 'Umbrella sampling', edited_by: f.users.northPi }]);
      await become(admin, f.users.northOwner);
      const events = await admin.query("select action, actor_id, target_id from public.audit_events where action like 'content.concept%'");
      expect(events.rows).toEqual([{ action: 'content.concept_created', actor_id: f.users.northPi, target_id: row.id }]);
    });
  });

  it('keeps identifiers unique and usable for any title', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      expect((await create('Umbrella sampling')).slug).toBe('umbrella-sampling');
      expect((await create('Umbrella sampling')).slug).toBe('umbrella-sampling-2');
      expect((await create('Umbrella  SAMPLING!')).slug).toBe('umbrella-sampling-3');
      expect((await create('Ω')).slug).toBe('concept');
      expect((await create('x')).slug).toBe('concept-x');
      expect((await create('Li–S / polysulfides (Li2S8)')).slug).toBe('li-s-polysulfides-li2s8');
    });
  });

  it('refuses members, the owner, guests and outsiders', async () => {
    await asAdmin(async () => {
      const args = [f.workspaces.north, 'concept', 'Not allowed', '', [], 'workspace'];
      for (const user of [f.users.northStudent, f.users.northOwner, f.users.visitor]) {
        await become(admin, user);
        await expectRefused(admin, CREATE, args, NOT_A_CURATOR);
      }
      // Someone who is not in the workspace cannot tell that it exists.
      await become(admin, f.users.harborPi);
      await expectRefused(admin, CREATE, args, NOT_FOUND);
      await become(admin, null);
      await expectRefused(admin, CREATE, args, ['28000']);
      await resetRole(admin);
      expect(await count(admin, "select 1 from public.entities where title = 'Not allowed'")).toBe(0);
    });
  });

  it('lets a designated curator who is not the PI add a concept', async () => {
    await asAdmin(async () => {
      await admin.query('update public.workspace_memberships set can_curate = true where workspace_id = $1 and user_id = $2', [
        f.workspaces.north,
        f.users.northStudent,
      ]);
      await become(admin, f.users.northStudent);
      expect((await create()).created_by).toBe(f.users.northStudent);
      // Curating is not reviewing.
      await expectRefused(admin, "select app.review_content('entity', $1, 'approved', '')", [f.entities.northDft], ['42501']);
    });
    await asAdmin(async () => {
      await expectRefused(
        admin,
        'update public.workspace_memberships set can_curate = true where workspace_id = $1 and user_id = $2',
        [f.workspaces.north, f.users.visitor],
        ['23514'],
      );
    });
  });

  it('validates every field', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const base = [f.workspaces.north, 'concept', 'Valid title', '', [], 'workspace'];
      const withField = (index: number, value: unknown) => base.map((v, i) => (i === index ? value : v));
      await expectRefused(admin, CREATE, withField(1, 'publication'), INVALID);
      await expectRefused(admin, CREATE, withField(1, 'person'), INVALID);
      await expectRefused(admin, CREATE, withField(2, '   '), INVALID);
      await expectRefused(admin, CREATE, withField(2, 'x'.repeat(201)), INVALID);
      await expectRefused(admin, CREATE, withField(3, 'x'.repeat(1001)), INVALID);
      await expectRefused(admin, CREATE, withField(4, ['Not A Tag']), INVALID);
      await expectRefused(admin, CREATE, withField(4, Array(9).fill('a')), INVALID);
      await expectRefused(admin, CREATE, withField(5, 'personal'), INVALID);
      await expectRefused(admin, CREATE, withField(5, 'project'), INVALID);
    });
  });
});

describe('editing a concept', () => {
  it('saves a new version, keeps the old one and returns a reviewed concept to draft', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query("select app.review_content('entity', $1, 'approved', '')", [f.entities.northDft]);
      const before = await entity(f.entities.northDft);
      expect(before).toMatchObject({ review_status: 'reviewed', version: 1 });

      const { rows } = await admin.query(UPDATE, [
        f.entities.northDft, 1, 'method', 'Density functional theory', 'A shorter summary.', ['electronic-structure', 'theory'], 'workspace', 'Shortened.',
      ]);
      expect(rows[0]).toMatchObject({
        title: 'Density functional theory',
        summary: 'A shorter summary.',
        version: 2,
        slug: before.slug,
        review_status: 'draft',
        reviewed_by: null,
        reviewed_at: null,
      });
      const versions = await admin.query('select version, title, change_note, edited_by from public.entity_versions where entity_id = $1 order by version', [f.entities.northDft]);
      expect(versions.rows).toEqual([
        { version: 1, title: before.title, change_note: '', edited_by: before.created_by },
        { version: 2, title: 'Density functional theory', change_note: 'Shortened.', edited_by: f.users.northPi },
      ]);
    });
  });

  it('refuses an edit based on a stale version', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const args = (version: number, title: string) => [f.entities.northDft, version, 'method', title, 's', [], 'workspace', ''];
      await admin.query(UPDATE, args(1, 'First edit'));
      await expectRefused(admin, UPDATE, args(1, 'Second edit from the old page'), CONFLICT);
      expect((await entity(f.entities.northDft)).title).toBe('First edit');
      await admin.query(UPDATE, args(2, 'Second edit'));
    });
  });

  it('treats saving without changes as no edit', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await admin.query("select app.review_content('entity', $1, 'approved', '')", [f.entities.northDft]);
      const e = await entity(f.entities.northDft);
      const { rows } = await admin.query(UPDATE, [e.id, 1, e.type, e.title, e.summary, e.tags, e.access, '']);
      expect(rows[0]).toMatchObject({ version: 1, review_status: 'reviewed' });
      expect(await count(admin, 'select 1 from public.entity_versions where entity_id = $1', [e.id])).toBe(1);
    });
  });

  it('refuses non-curators, unreadable concepts and invalid input', async () => {
    await asAdmin(async () => {
      const args = [f.entities.northDft, 1, 'method', 'Changed', '', [], 'workspace', ''];
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, UPDATE, args, NOT_A_CURATOR);
      }
      await become(admin, f.users.visitor);
      await expectRefused(admin, UPDATE, args, NOT_FOUND);
      await expectRefused(admin, UPDATE, [f.entities.northPython, 1, 'software', 'Changed', '', [], 'guest_shared', ''], NOT_A_CURATOR);
      await become(admin, f.users.harborPi);
      await expectRefused(admin, UPDATE, args, NOT_FOUND);
      await become(admin, f.users.northPi);
      await expectRefused(admin, UPDATE, [f.entities.northDft, 1, 'method', ' ', '', [], 'workspace', ''], INVALID);
      await expectRefused(admin, UPDATE, [f.entities.northDft, 1, 'claim', 'x', '', [], 'workspace', ''], INVALID);
      await expectRefused(admin, UPDATE, [f.entities.northDft, 1, 'method', 'x', '', [], 'workspace', 'n'.repeat(501)], INVALID);
      await expectRefused(admin, UPDATE, [f.entities.harborMd, 1, 'method', 'x', '', [], 'workspace', ''], NOT_FOUND);
      expect((await entity(f.entities.northDft)).version).toBe(1);
    });
  });

  it('does not let a concept be made visible to guests by anyone but a curator, and applies the change at once', async () => {
    await asAdmin(async () => {
      const visibleToGuest = async () => {
        await become(admin, f.users.visitor);
        return count(admin, 'select 1 from public.entities where id = $1', [f.entities.northDft]);
      };
      expect(await visibleToGuest()).toBe(0);
      await become(admin, f.users.northPi);
      const e = await entity(f.entities.northDft);
      await admin.query(UPDATE, [e.id, 1, e.type, e.title, e.summary, e.tags, 'guest_shared', 'Shared with guests.']);
      expect(await visibleToGuest()).toBe(1);
      // The edit history stays with full members.
      expect(await count(admin, 'select 1 from public.entity_versions where entity_id = $1', [e.id])).toBe(0);
      await become(admin, f.users.northStudent);
      expect(await count(admin, 'select 1 from public.entity_versions where entity_id = $1', [e.id])).toBe(2);
    });
  });
});

describe('deleting a concept', () => {
  it('removes a draft concept with its links and history, and keeps an audit record', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      await admin.query(LINK, [f.workspaces.north, row.id, f.entities.northDft, 'uses', 'Test link.', 'workspace']);
      await admin.query(DELETE, [row.id]);
      await resetRole(admin);
      expect(await count(admin, 'select 1 from public.entities where id = $1', [row.id])).toBe(0);
      expect(await count(admin, 'select 1 from public.relationships where source_id = $1', [row.id])).toBe(0);
      expect(await count(admin, 'select 1 from public.entity_versions where entity_id = $1', [row.id])).toBe(0);
      const event = await admin.query("select metadata from public.audit_events where action = 'content.concept_deleted'");
      expect(event.rows[0].metadata).toMatchObject({ title: 'Umbrella sampling', slug: 'umbrella-sampling', links_removed: 1 });
    });
  });

  it('refuses to delete a concept that a lesson teaches, or one that is reviewed', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, DELETE, [f.entities.northDft], CONFLICT);
      const row = await create();
      await admin.query("select app.review_content('entity', $1, 'approved', '')", [row.id]);
      await expectRefused(admin, DELETE, [row.id], CONFLICT);
      await admin.query("select app.review_content('entity', $1, 'reopened', '')", [row.id]);
      await admin.query(DELETE, [row.id]);
    });
  });

  it('refuses non-curators and unreadable concepts', async () => {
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
      await resetRole(admin);
      expect(await count(admin, 'select 1 from public.entities where id = $1', [row.id])).toBe(1);
    });
  });
});

describe('links between concepts', () => {
  it('lets the PI add a draft link with its reason, and remove it again', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      const link = (await admin.query(LINK, [f.workspaces.north, row.id, f.entities.northDft, 'uses', '  Uses DFT energies.  ', 'workspace'])).rows[0];
      expect(link).toMatchObject({
        workspace_id: f.workspaces.north,
        source_id: row.id,
        target_id: f.entities.northDft,
        type: 'uses',
        rationale: 'Uses DFT energies.',
        review_status: 'draft',
        origin: 'curated',
        created_by: f.users.northPi,
      });
      await expectRefused(admin, LINK, [f.workspaces.north, row.id, f.entities.northDft, 'uses', 'Again.', 'workspace'], CONFLICT);
      await admin.query(UNLINK, [link.id]);
      expect(await count(admin, 'select 1 from public.relationships where id = $1', [link.id])).toBe(0);
      await expectRefused(admin, UNLINK, [link.id], NOT_FOUND);
      await become(admin, f.users.northOwner);
      const actions = await admin.query("select action from public.audit_events where action like 'content.link%' order by id");
      expect(actions.rows.map((r) => r.action)).toEqual(['content.link_created', 'content.link_deleted']);
    });
  });

  it('refuses a link that would close a prerequisite loop, directly or through other concepts', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const a = await create('Loop A', 'concept');
      const b = await create('Loop B', 'concept');
      const c = await create('Loop C', 'concept');
      const requires = (source: string, target: string) => [f.workspaces.north, source, target, 'requires', 'Test.', 'workspace'];
      await admin.query(LINK, requires(a.id, b.id));
      await admin.query(LINK, requires(b.id, c.id));
      await expectRefused(admin, LINK, requires(b.id, a.id), ['RA422']);
      await expectRefused(admin, LINK, requires(c.id, a.id), ['RA422']);
      // Other link types do not order concepts, so they cannot form a prerequisite loop.
      await admin.query(LINK, [f.workspaces.north, c.id, a.id, 'related_to', 'Thematic.', 'workspace']);
    });
  });

  it('validates the link and both of its ends', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const row = await create();
      const base = [f.workspaces.north, row.id, f.entities.northDft, 'uses', 'Reason.', 'workspace'];
      const withField = (index: number, value: unknown) => base.map((v, i) => (i === index ? value : v));
      await expectRefused(admin, LINK, withField(3, 'cites'), INVALID);
      await expectRefused(admin, LINK, withField(4, '  '), INVALID);
      await expectRefused(admin, LINK, withField(4, 'r'.repeat(501)), INVALID);
      await expectRefused(admin, LINK, withField(5, 'personal'), INVALID);
      // The same concept on both ends, a concept of another workspace, a missing concept.
      await expectRefused(admin, LINK, withField(2, row.id), NOT_FOUND);
      await expectRefused(admin, LINK, withField(2, f.entities.harborMd), NOT_FOUND);
      await expectRefused(admin, LINK, withField(2, '00000000-0000-4000-8000-000000000000'), NOT_FOUND);
      await expectRefused(admin, LINK, withField(0, f.workspaces.harbor), NOT_FOUND);
    });
  });

  it('refuses non-curators for adding and removing links', async () => {
    await asAdmin(async () => {
      const existing = (await admin.query<{ id: string }>(
        "select id from public.relationships where workspace_id = $1 and access = 'workspace' limit 1",
        [f.workspaces.north],
      )).rows[0]!.id;
      const args = [f.workspaces.north, f.entities.northDft, f.entities.northPython, 'related_to', 'Reason.', 'workspace'];
      for (const user of [f.users.northStudent, f.users.northOwner]) {
        await become(admin, user);
        await expectRefused(admin, LINK, args, NOT_A_CURATOR);
        await expectRefused(admin, UNLINK, [existing], NOT_A_CURATOR);
      }
      await become(admin, f.users.visitor);
      await expectRefused(admin, LINK, args, NOT_FOUND);
      await expectRefused(admin, UNLINK, [existing], NOT_FOUND);
      await become(admin, f.users.harborPi);
      await expectRefused(admin, LINK, args, NOT_FOUND);
      await expectRefused(admin, UNLINK, [existing], NOT_FOUND);
      await resetRole(admin);
      expect(await count(admin, 'select 1 from public.relationships where id = $1', [existing])).toBe(1);
    });
  });

  it('does not let a curator link to a record they cannot read', async () => {
    await asAdmin(async () => {
      const hidden = (await admin.query<{ id: string }>(
        `insert into public.entities (workspace_id, project_id, type, slug, title, access, created_by)
         values ($1, $2, 'concept', 'restricted-concept', 'Restricted concept', 'project', $3) returning id`,
        [f.workspaces.north, f.projects.northRestricted, f.users.northStudent],
      )).rows[0]!.id;
      await become(admin, f.users.northPi);
      await expectRefused(admin, LINK, [f.workspaces.north, f.entities.northDft, hidden, 'uses', 'Reason.', 'workspace'], NOT_FOUND);
      await expectRefused(admin, UPDATE, [hidden, 1, 'concept', 'Changed', '', [], 'workspace', ''], NOT_FOUND);
      await expectRefused(admin, DELETE, [hidden], NOT_FOUND);
    });
  });
});

describe('there is no other way to write content', () => {
  it('still refuses direct writes for a curator, and the functions for the login role', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, "insert into public.entities (workspace_id, type, slug, title) values ($1, 'concept', 'direct', 'Direct')", [f.workspaces.north], ['42501']);
      await expectRefused(admin, "update public.entities set title = 'Direct'", [], ['42501']);
      await expectRefused(admin, 'delete from public.relationships', [], ['42501']);
      await expectRefused(admin, "update public.entity_versions set title = 'Rewritten'", [], ['42501']);
      await expectRefused(admin, 'delete from public.entity_versions', [], ['42501']);
      await expectRefused(admin, 'update public.workspace_memberships set can_curate = true', [], ['42501']);
      await resetRole(admin);
      await expectRefused(admin, "update public.entity_versions set title = 'Rewritten'", [], ['23001']);
    });
    await asApp(async () => {
      await expectRefused(app, CREATE, [f.workspaces.north, 'concept', 'x', '', [], 'workspace'], ['42501']);
      await expectRefused(app, DELETE, [f.entities.northDft], ['42501']);
    });
  });

  it('gives every seeded concept its first version', async () => {
    expect(await count(admin, 'select 1 from public.entities e where not exists (select 1 from public.entity_versions v where v.entity_id = e.id and v.version = 1)')).toBe(0);
  });
});
