import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
import { seed } from '../support/seed-facts';
import { demo } from '../support/env';

/**
 * Authorization tests against a real PostgreSQL database with the migrations
 * and the synthetic seed applied. Most tests are negative: they prove that
 * something is refused. Every test runs in a transaction that is rolled back.
 */

const CONTENT_TABLES = [
  'profiles',
  'workspaces',
  'workspace_memberships',
  'projects',
  'project_memberships',
  'audit_events',
  'entities',
  'relationships',
  'lessons',
  'lesson_versions',
  'learning_paths',
  'path_steps',
  'lesson_progress',
  'review_decisions',
  'reference_checks',
  'entity_versions',
  'publications',
  'publication_authors',
];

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

// Tests about the web app's own login role use the same connection the app uses.
const asApp = (fn: () => Promise<void>) => inRolledBackTransaction(app, fn);
// Tests that act as signed-in users run on the admin connection after `become`,
// starting from the seed state (see inCleanTransaction).
const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);

describe('schema guarantees', () => {
  it('has row-level security enabled on every table in the public schema', async () => {
    const { rows } = await admin.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'`,
    );
    expect(rows.map((r) => r.relname).sort()).toEqual([...CONTENT_TABLES].sort());
    expect(rows.filter((r) => !r.relrowsecurity).map((r) => r.relname)).toEqual([]);
  });

  it('grants nothing on application tables to PUBLIC', async () => {
    const { rows } = await admin.query(
      `select table_schema, table_name, privilege_type
       from information_schema.table_privileges
       where grantee = 'PUBLIC' and table_schema in ('public', 'auth', 'app')`,
    );
    expect(rows).toEqual([]);
  });

  it('connects the web app as a role that cannot bypass row-level security', async () => {
    const { rows } = await app.query<{ rolsuper: boolean; rolbypassrls: boolean; rolinherit: boolean; current_user: string }>(
      'select rolsuper, rolbypassrls, rolinherit, current_user from pg_roles where rolname = current_user',
    );
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolinherit: false, current_user: 'atlas_app' });
  });

  it('does not let any application role own a table (owners bypass their own policies)', async () => {
    const { rows } = await admin.query(
      `select tablename from pg_tables
       where schemaname in ('public', 'auth') and tableowner in ('atlas_app', 'authenticated', 'atlas_auth')`,
    );
    expect(rows).toEqual([]);
  });
});

describe('default deny', () => {
  it('refuses every table to the login role until it switches role', async () => {
    await asApp(async () => {
      for (const table of CONTENT_TABLES) {
        await expectRefused(app, `select 1 from public.${table} limit 1`, [], ['42501']);
      }
      await expectRefused(app, 'select 1 from auth.users limit 1', [], ['42501']);
    });
  });

  it('shows no rows at all to an authenticated role without an identity', async () => {
    await asApp(async () => {
      await become(app, null);
      for (const table of CONTENT_TABLES) {
        expect(await count(app, `select 1 from public.${table}`), table).toBe(0);
      }
    });
  });

  it('shows no rows to an identity that is not a member of any workspace', async () => {
    await asApp(async () => {
      await become(app, '00000000-0000-4000-8000-000000000000');
      for (const table of CONTENT_TABLES) {
        expect(await count(app, `select 1 from public.${table}`), table).toBe(0);
      }
    });
  });

  it('isolates workspaces on the web app’s own connection and login role', async () => {
    await asApp(async () => {
      await become(app, f.users.northStudent);
      const { rows } = await app.query<{ id: string }>('select id from public.workspaces');
      expect(rows.map((r) => r.id)).toEqual([f.workspaces.north]);
      expect(await count(app, 'select 1 from public.entities where workspace_id = $1', [f.workspaces.harbor])).toBe(0);
      expect(await count(app, 'select 1 from public.lessons where id = $1', [f.lessons.harborMd])).toBe(0);
      expect(await count(app, 'select 1 from public.entities where workspace_id = $1', [f.workspaces.north])).toBe(seed.north.concepts);
    });
  });

  it('never exposes credentials to signed-in users', async () => {
    await asApp(async () => {
      await become(app, f.users.northOwner);
      await expectRefused(app, 'select encrypted_password from auth.users', [], ['42501']);
    });
  });

  it('limits the credential role to credentials and sign-in audit events', async () => {
    await asApp(async () => {
      await app.query('set local role atlas_auth');
      expect(await count(app, 'select 1 from auth.users')).toBeGreaterThan(0);
      for (const table of CONTENT_TABLES.filter((t) => t !== 'audit_events')) {
        await expectRefused(app, `select 1 from public.${table} limit 1`, [], ['42501']);
      }
      await expectRefused(app, 'select 1 from public.audit_events', [], ['42501']);
      await expectRefused(app, "update auth.users set email = 'x@example.org'", [], ['42501']);
      await app.query("insert into public.audit_events (action) values ('auth.login_failed')");
      await expectRefused(app, "insert into public.audit_events (action) values ('workspace.deleted')", [], ['42501']);
      await expectRefused(
        app,
        "insert into public.audit_events (action, workspace_id) values ('auth.login_failed', $1)",
        [f.workspaces.north],
        ['42501'],
      );
    });
  });
});

describe('workspace isolation', () => {
  it('shows a member only their own workspace', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      const { rows } = await admin.query<{ id: string }>('select id from public.workspaces');
      expect(rows.map((r) => r.id)).toEqual([f.workspaces.north]);
      for (const table of ['entities', 'relationships', 'lessons', 'lesson_versions', 'learning_paths', 'path_steps', 'projects', 'project_memberships', 'workspace_memberships']) {
        expect(await count(admin, `select 1 from public.${table} where workspace_id = $1`, [f.workspaces.harbor]), table).toBe(0);
        expect(await count(admin, `select 1 from public.${table} where workspace_id <> $1`, [f.workspaces.north]), table).toBe(0);
      }
    });
  });

  it('returns nothing for direct lookups of records in another workspace', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      expect(await count(admin, 'select 1 from public.lessons where id = $1', [f.lessons.harborMd])).toBe(0);
      expect(await count(admin, 'select 1 from public.lesson_versions where lesson_id = $1', [f.lessons.harborMd])).toBe(0);
      expect(await count(admin, 'select 1 from public.entities where id = $1', [f.entities.harborMd])).toBe(0);
      expect(await count(admin, 'select 1 from public.projects where id = $1', [f.projects.harborOpen])).toBe(0);
      expect(await count(admin, 'select 1 from public.learning_paths where id = $1', [f.paths.harbor])).toBe(0);
      expect(await count(admin, 'select 1 from public.workspaces where id = $1', [f.workspaces.harbor])).toBe(0);
    });
  });

  it('applies in both directions', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.harborPi);
      expect(await count(admin, 'select 1 from public.entities where workspace_id = $1', [f.workspaces.north])).toBe(0);
      expect(await count(admin, 'select 1 from public.lessons where workspace_id = $1', [f.workspaces.north])).toBe(0);
      expect(await count(admin, 'select 1 from public.entities')).toBe(seed.harbor.concepts);
    });
  });

  it('hides people of other workspaces', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      const { rows } = await admin.query<{ id: string }>('select id from public.profiles');
      const visible = rows.map((r) => r.id).sort();
      expect(visible).toEqual([f.users.northOwner, f.users.northPi, f.users.northStudent, f.users.visitor].sort());
      expect(visible).not.toContain(f.users.harborPi);
    });
  });

  it('does not let a user add themselves to another workspace', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await expectRefused(
        admin,
        "insert into public.workspace_memberships (workspace_id, user_id, role) values ($1, $2, 'owner')",
        [f.workspaces.harbor, f.users.northStudent],
        ['42501'],
      );
      await expectRefused(admin, "update public.workspace_memberships set role = 'owner' where user_id = $1", [f.users.northStudent], ['42501']);
    });
  });
});

describe('roles inside a workspace', () => {
  it('shows a guest only what was explicitly shared with guests', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.visitor);
      const north = [f.workspaces.north];
      expect(await count(admin, "select 1 from public.entities where workspace_id = $1 and access <> 'guest_shared'", north)).toBe(0);
      expect(await count(admin, 'select 1 from public.entities where workspace_id = $1', north)).toBe(seed.north.guestSharedConcepts);
      expect(await count(admin, 'select 1 from public.relationships where workspace_id = $1', north)).toBe(1);
      const lessons = await admin.query<{ id: string }>('select id from public.lessons where workspace_id = $1', north);
      expect(lessons.rows.map((r) => r.id)).toEqual([f.lessons.northGuestShared]);
      expect(await count(admin, 'select 1 from public.lesson_versions where lesson_id = $1', [f.lessons.northDft])).toBe(0);
      expect(await count(admin, 'select 1 from public.projects where workspace_id = $1', north)).toBe(0);
    });
  });

  it('shows a guest a shared learning path without the steps they cannot read', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.visitor);
      expect(await count(admin, 'select 1 from public.learning_paths where id = $1', [f.paths.north])).toBe(1);
      const steps = await admin.query<{ lesson_id: string }>('select lesson_id from public.path_steps where path_id = $1', [f.paths.north]);
      expect(steps.rows.map((r) => r.lesson_id)).toEqual([f.lessons.northGuestShared]);
    });
  });

  it('gives a guest no member directory', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.visitor);
      const members = await admin.query<{ user_id: string }>(
        'select user_id from public.workspace_memberships where workspace_id = $1',
        [f.workspaces.north],
      );
      expect(members.rows.map((r) => r.user_id)).toEqual([f.users.visitor]);
      // The same person is a full member of the other workspace and sees its people, not the first one's.
      const profiles = await admin.query<{ id: string }>('select id from public.profiles');
      expect(profiles.rows.map((r) => r.id).sort()).toEqual([f.users.visitor, f.users.harborPi, f.users.harborStudent].sort());
    });
  });

  it('hides an edge when one of its endpoints is hidden', async () => {
    await asAdmin(async () => {
      // Share an edge with guests while one endpoint stays workspace-only.
      await admin.query(
        `update public.relationships set access = 'guest_shared'
         where workspace_id = $1 and source_id = $2`,
        [f.workspaces.north, f.entities.northDft],
      );
      await become(admin, f.users.visitor);
      expect(
        await count(admin, 'select 1 from public.relationships where source_id = $1 or target_id = $1', [f.entities.northDft]),
      ).toBe(0);
    });
  });

  it('keeps a restricted project from the PI and the owner, and shows it to its members', async () => {
    await asAdmin(async () => {
      for (const outsider of [f.users.northPi, f.users.northOwner]) {
        await become(admin, outsider);
        expect(await count(admin, 'select 1 from public.projects where id = $1', [f.projects.northRestricted])).toBe(0);
        expect(await count(admin, 'select 1 from public.project_memberships where project_id = $1', [f.projects.northRestricted])).toBe(0);
        expect(await count(admin, 'select 1 from public.projects where id = $1', [f.projects.northOpen])).toBe(1);
      }
      await become(admin, f.users.northStudent);
      expect(await count(admin, 'select 1 from public.projects where id = $1', [f.projects.northRestricted])).toBe(1);
    });
  });

  it('hides a project-restricted record from workspace members outside the project', async () => {
    await asAdmin(async () => {
      await admin.query(
        `insert into public.entities (workspace_id, project_id, type, slug, title, access, created_by)
         values ($1, $2, 'hypothesis', 'restricted-hypothesis', 'Restricted test hypothesis', 'project', $3)`,
        [f.workspaces.north, f.projects.northRestricted, f.users.northStudent],
      );
      const visibleTo = async (user: string) => {
        await become(admin, user);
        return count(admin, "select 1 from public.entities where slug = 'restricted-hypothesis'");
      };
      expect(await visibleTo(f.users.northStudent)).toBe(1);
      expect(await visibleTo(f.users.northPi)).toBe(0);
      expect(await visibleTo(f.users.northOwner)).toBe(0);
      expect(await visibleTo(f.users.visitor)).toBe(0);
      expect(await visibleTo(f.users.harborPi)).toBe(0);
    });
  });

  it('shows a personal draft to its creator only', async () => {
    await asAdmin(async () => {
      await admin.query(
        `insert into public.entities (workspace_id, type, slug, title, access, created_by)
         values ($1, 'concept', 'personal-draft', 'Personal draft', 'personal', $2)`,
        [f.workspaces.north, f.users.northStudent],
      );
      const visibleTo = async (user: string) => {
        await become(admin, user);
        return count(admin, "select 1 from public.entities where slug = 'personal-draft'");
      };
      expect(await visibleTo(f.users.northStudent)).toBe(1);
      expect(await visibleTo(f.users.northPi)).toBe(0);
      expect(await visibleTo(f.users.northOwner)).toBe(0);
    });
  });

  it('removes all access as soon as a membership is suspended', async () => {
    await asAdmin(async () => {
      await admin.query(
        "update public.workspace_memberships set status = 'suspended' where workspace_id = $1 and user_id = $2",
        [f.workspaces.north, f.users.northStudent],
      );
      await become(admin, f.users.northStudent);
      for (const table of ['workspaces', 'workspace_memberships', 'entities', 'relationships', 'lessons', 'lesson_versions', 'learning_paths', 'path_steps', 'projects']) {
        expect(await count(admin, `select 1 from public.${table}`), table).toBe(0);
      }
      await expectRefused(
        admin,
        "insert into public.lesson_progress (lesson_id, workspace_id, user_id, status, lesson_version) values ($1, $2, $3, 'in_progress', 1)",
        [f.lessons.northDft, f.workspaces.north, f.users.northStudent],
        ['42501'],
      );
    });
  });

  it('shows the sign-in audit log to nobody and workspace events to owners and admins only', async () => {
    await asAdmin(async () => {
      await admin.query("insert into public.audit_events (action, actor_id) values ('auth.login_succeeded', $1)", [f.users.northOwner]);
      await admin.query("insert into public.audit_events (action, workspace_id) values ('workspace.test_event', $1)", [f.workspaces.north]);
      const visibleTo = async (user: string) => {
        await become(admin, user);
        return (await admin.query<{ action: string }>('select action from public.audit_events')).rows.map((r) => r.action);
      };
      expect(await visibleTo(f.users.northOwner)).toEqual(['workspace.test_event']);
      expect(await visibleTo(f.users.northPi)).toEqual([]);
      expect(await visibleTo(f.users.northStudent)).toEqual([]);
      expect(await visibleTo(f.users.harborPi)).toEqual([]);
    });
  });
});

describe('lesson progress belongs to the learner', () => {
  const insert =
    "insert into public.lesson_progress (lesson_id, workspace_id, user_id, status, lesson_version) values ($1, $2, $3, 'in_progress', 1)";

  it('lets a learner record, change and delete their own progress', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await admin.query(insert, [f.lessons.northDft, f.workspaces.north, f.users.northStudent]);
      const updated = await admin.query(
        "update public.lesson_progress set status = 'completed', completed_at = now() where lesson_id = $1",
        [f.lessons.northDft],
      );
      expect(updated.rowCount).toBe(1);
      expect((await admin.query('delete from public.lesson_progress where lesson_id = $1', [f.lessons.northDft])).rowCount).toBe(1);
    });
  });

  it('hides a learner’s progress from everyone else, including the PI and the owner', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await admin.query(insert, [f.lessons.northDft, f.workspaces.north, f.users.northStudent]);
      for (const other of [f.users.northPi, f.users.northOwner, f.users.visitor, f.users.harborPi]) {
        await become(admin, other);
        expect(await count(admin, 'select 1 from public.lesson_progress')).toBe(0);
      }
      await become(admin, f.users.northStudent);
      expect(await count(admin, 'select 1 from public.lesson_progress')).toBe(1);
    });
  });

  it('refuses progress written in someone else’s name', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      await expectRefused(admin, insert, [f.lessons.northDft, f.workspaces.north, f.users.northStudent], ['42501']);
    });
  });

  it('refuses progress on a lesson of another workspace', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await expectRefused(admin, insert, [f.lessons.harborMd, f.workspaces.harbor, f.users.northStudent], ['42501']);
      // Pairing the foreign lesson with the caller's own workspace does not help either.
      await expectRefused(admin, insert, [f.lessons.harborMd, f.workspaces.north, f.users.northStudent], ['42501', '23503']);
    });
  });

  it('refuses progress on a lesson that is not shared with the caller', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.visitor);
      await expectRefused(admin, insert, [f.lessons.northDft, f.workspaces.north, f.users.visitor], ['42501']);
      await admin.query(insert, [f.lessons.northGuestShared, f.workspaces.north, f.users.visitor]);
    });
  });

  it('does not let anyone change or delete another learner’s progress', async () => {
    await asAdmin(async () => {
      await admin.query(insert, [f.lessons.northDft, f.workspaces.north, f.users.northPi]);
      await become(admin, f.users.northStudent);
      expect((await admin.query("update public.lesson_progress set status = 'not_started' where user_id = $1", [f.users.northPi])).rowCount).toBe(0);
      expect((await admin.query('delete from public.lesson_progress where user_id = $1', [f.users.northPi])).rowCount).toBe(0);
      await resetRole(admin);
      expect(await count(admin, 'select 1 from public.lesson_progress where user_id = $1', [f.users.northPi])).toBe(1);
    });
  });

  it('does not let a learner reassign their progress row to someone else', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northStudent);
      await admin.query(insert, [f.lessons.northDft, f.workspaces.north, f.users.northStudent]);
      await expectRefused(admin, 'update public.lesson_progress set user_id = $1', [f.users.northPi], ['42501']);
    });
  });
});

describe('content is read-only for application users in this release', () => {
  it('refuses writes to curated content, even for the owner', async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northOwner);
      await expectRefused(admin, "update public.lessons set title = 'changed'", [], ['42501']);
      await expectRefused(admin, 'delete from public.entities', [], ['42501']);
      await expectRefused(admin, "update public.lesson_versions set content_license = 'x'", [], ['42501']);
      await expectRefused(admin, 'delete from public.relationships', [], ['42501']);
      await expectRefused(admin, "update public.workspaces set name = 'changed'", [], ['42501']);
      await expectRefused(admin, "update public.projects set visibility = 'workspace'", [], ['42501']);
      await expectRefused(
        admin,
        "insert into public.project_memberships (project_id, workspace_id, user_id, role) values ($1, $2, $3, 'lead')",
        [f.projects.northRestricted, f.workspaces.north, f.users.northOwner],
        ['42501'],
      );
      await expectRefused(admin, 'delete from public.audit_events', [], ['42501']);
    });
  });
});

describe('cross-workspace references are impossible at the schema level', () => {
  it('rejects an edge between entities of two workspaces', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        "insert into public.relationships (workspace_id, source_id, target_id, type) values ($1, $2, $3, 'related_to')",
        [f.workspaces.north, f.entities.northDft, f.entities.harborMd],
        ['23503'],
      );
    });
  });

  it('rejects a lesson that teaches a concept of another workspace', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        `insert into public.lessons (workspace_id, slug, title, concept_id, level, estimated_minutes)
         values ($1, 'cross-tenant', 'Cross tenant', $2, 'introductory', 5)`,
        [f.workspaces.north, f.entities.harborMd],
        ['23503'],
      );
    });
  });

  it('rejects a path step that points at a lesson of another workspace', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        'insert into public.path_steps (path_id, workspace_id, lesson_id, position) values ($1, $2, $3, 99)',
        [f.paths.north, f.workspaces.north, f.lessons.harborMd],
        ['23503'],
      );
    });
  });

  it('rejects a project member who is not a member of the project’s workspace', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        "insert into public.project_memberships (project_id, workspace_id, user_id, role) values ($1, $2, $3, 'viewer')",
        [f.projects.northOpen, f.workspaces.north, f.users.harborPi],
        ['23503'],
      );
      await expectRefused(
        admin,
        "insert into public.project_memberships (project_id, workspace_id, user_id, role) values ($1, $2, $3, 'viewer')",
        [f.projects.northOpen, f.workspaces.harbor, f.users.harborPi],
        ['23503'],
      );
    });
  });

  it('rejects progress for a person outside the lesson’s workspace', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        "insert into public.lesson_progress (lesson_id, workspace_id, user_id, status, lesson_version) values ($1, $2, $3, 'in_progress', 1)",
        [f.lessons.northDft, f.workspaces.north, f.users.harborPi],
        ['23503'],
      );
    });
  });

  it('keeps published lesson versions immutable, even for the schema owner', async () => {
    await asAdmin(async () => {
      await expectRefused(admin, "update public.lesson_versions set content_license = 'changed'", [], ['23001']);
    });
  });

  it('requires provenance for AI-proposed edges', async () => {
    await asAdmin(async () => {
      await expectRefused(
        admin,
        `insert into public.relationships (workspace_id, source_id, target_id, type, origin)
         values ($1, $2, $3, 'related_to', 'ai_proposed')`,
        [f.workspaces.north, f.entities.northDft, f.entities.northPython],
        ['23514'],
      );
    });
  });
});

describe('seeded demo data', () => {
  it('is entirely flagged as demo data', async () => {
    // asAdmin hides private workspaces and local accounts (ADR 0017, 0018).
    await asAdmin(async () => {
      for (const table of ['workspaces', 'projects', 'entities', 'relationships', 'lessons', 'learning_paths', 'publications']) {
        expect(await count(admin, `select 1 from public.${table} where not is_demo`), table).toBe(0);
      }
      for (const table of ['entities', 'relationships', 'lessons']) {
        expect(await count(admin, `select 1 from public.${table} where origin <> 'demo_seed'`), table).toBe(0);
      }
      // People are demo accounts, or local accounts added with `npm run user:add`
      // (ADR 0017). The demo flag of a profile must match its address exactly.
      const demoAddress = "u.email like '%@atlas-demo.example'";
      expect(await count(admin, `select 1 from auth.users u join public.profiles p on p.id = u.id where p.is_demo <> (${demoAddress})`)).toBe(0);
      expect(await count(admin, `select 1 from auth.users u left join public.profiles p on p.id = u.id where p.id is null and ${demoAddress}`)).toBe(0);
      expect(await count(admin, `select 1 from auth.users u where ${demoAddress}`)).toBe(Object.keys(demo).length);
    });
  });

  it('stores lesson bodies that satisfy the shared schema and ships no pre-checked citation', async () => {
    const { rows } = await admin.query<{ body: unknown; slug: string }>(
      'select v.body, l.slug from public.lesson_versions v join public.lessons l on l.id = v.lesson_id',
    );
    expect(rows).toHaveLength(seed.north.lessons + seed.harbor.lessons);
    for (const row of rows) {
      const body = lessonBodySchema.parse(row.body);
      expect(body.references.length, row.slug).toBeGreaterThan(0);
      expect(body.code, row.slug).not.toContain('{{example:');
    }
    // The seed never inserts a citation check: only a reviewer can record one.
    const seedScript = readFileSync(join(process.cwd(), 'scripts', 'db.mjs'), 'utf8');
    expect(seedScript).not.toMatch(/reference_checks|check_reference/);
  });

  it('matches the seed facts that the API and end-to-end tests rely on', async () => {
    const north = [f.workspaces.north];
    expect(await count(admin, 'select 1 from public.entities where workspace_id = $1', north)).toBe(seed.north.concepts);
    expect(await count(admin, 'select 1 from public.relationships where workspace_id = $1', north)).toBe(seed.north.links);
    expect(await count(admin, 'select 1 from public.lessons where workspace_id = $1', north)).toBe(seed.north.lessons);
    const citations = await admin.query<{ n: string }>(
      `select coalesce(sum(jsonb_array_length(v.body -> 'references')), 0) as n
       from public.lessons l join public.lesson_versions v on v.lesson_id = l.id and v.version = l.current_version
       where l.workspace_id = $1`,
      north,
    );
    expect(Number(citations.rows[0]!.n)).toBe(seed.north.citations);
    expect(await count(admin, "select 1 from public.entities where workspace_id = $1 and 'kinetics' = any(tags)", north)).toBe(seed.north.kineticsConcepts);
    expect(await count(admin, 'select 1 from public.lessons where workspace_id = $1', [f.workspaces.harbor])).toBe(seed.harbor.lessons);
  });

  it('seeds an acyclic prerequisite graph', async () => {
    const { rows } = await admin.query<{ cycles: string }>(
      `with recursive walk (start, node, depth) as (
         select source_id, target_id, 1 from public.relationships where type = 'requires'
         union all
         select w.start, r.target_id, w.depth + 1
         from walk w join public.relationships r on r.source_id = w.node and r.type = 'requires'
         where w.depth < 60 and w.node <> w.start
       )
       select count(*) as cycles from walk where node = start`,
    );
    expect(Number(rows[0]!.cycles)).toBe(0);
  });
});
