#!/usr/bin/env node
// Database tasks: migrate | seed | reset | status
//
// Local accounts (added with `npm run user:add`) survive `seed`, which gives
// them back their memberships in the demo workspaces; `reset` refuses to run
// while they exist unless called with --drop-local-accounts.
//
// db/migrations is the single source of truth for the schema. Files are applied
// in name order, each in its own transaction, and recorded with a checksum in
// atlas_meta.schema_migrations. An applied file must never be edited; add a new
// migration instead.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { loadLesson } from './lib/content.mjs';
import { adminConnection, isLocalHost, loadEnv, repoRoot, requireEnv } from './lib/env.mjs';
import { captureLocalMemberships, countLocalAccounts, restoreLocalMemberships } from './lib/local-accounts.mjs';
import { hashPassword } from './lib/password.mjs';

loadEnv();

const MIGRATIONS_DIR = join(repoRoot, 'db', 'migrations');
const BOOTSTRAP_FILE = join(repoRoot, 'db', 'bootstrap', '0000_local_platform.sql');

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const readSql = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

async function withClient(fn) {
  const client = new pg.Client(adminConnection());
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function inTransaction(client, fn) {
  await client.query('begin');
  try {
    const result = await fn();
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function ensureMeta(client) {
  await client.query('create schema if not exists atlas_meta');
  await client.query(`
    create table if not exists atlas_meta.schema_migrations (
      version text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`);
}

async function applyFile(client, version, sql) {
  await inTransaction(client, async () => {
    await client.query(sql);
    await client.query('insert into atlas_meta.schema_migrations (version, checksum) values ($1, $2)', [
      version,
      sha256(sql),
    ]);
  });
  console.log(`  applied ${version}`);
}

async function migrate(client) {
  await ensureMeta(client);
  const applied = new Map(
    (await client.query('select version, checksum from atlas_meta.schema_migrations')).rows.map((r) => [r.version, r.checksum]),
  );

  // Plain PostgreSQL has no `auth` schema: install the local platform shim.
  // On Supabase the schema exists and the shim is skipped.
  const hasAuth = (await client.query("select 1 from pg_namespace where nspname = 'auth'")).rowCount > 0;
  if (!hasAuth) {
    await applyFile(client, 'bootstrap/0000_local_platform', readSql(BOOTSTRAP_FILE));
  }

  const files = readdirSync(MIGRATIONS_DIR).filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f)).sort();
  for (const file of files) {
    const version = file.replace(/\.sql$/, '');
    const sql = readSql(join(MIGRATIONS_DIR, file));
    if (applied.has(version)) {
      if (applied.get(version) !== sha256(sql)) {
        throw new Error(`Migration ${version} was edited after it was applied. Add a new migration instead.`);
      }
      continue;
    }
    await applyFile(client, version, sql);
  }

  await ensureAppLoginRole(client);
  console.log('Migrations are up to date.');
}

// The web app connects as `atlas_app`: a login role with no privileges of its
// own (NOINHERIT). It must `SET LOCAL ROLE` to `authenticated` or `atlas_auth`
// inside each transaction, so a forgotten role switch fails closed.
async function ensureAppLoginRole(client) {
  const local = (await client.query("select 1 from pg_roles where rolname = 'atlas_auth'")).rowCount > 0;
  if (!local) return;
  const password = requireEnv('ATLAS_DB_APP_PASSWORD');
  const exists = (await client.query("select 1 from pg_roles where rolname = 'atlas_app'")).rowCount > 0;
  const verb = exists ? 'alter' : 'create';
  const { rows } = await client.query(
    `select format('${verb} role atlas_app with login noinherit nosuperuser nocreatedb nocreaterole nobypassrls password %L', $1::text) as sql`,
    [password],
  );
  await client.query(rows[0].sql);
  await client.query('grant authenticated, atlas_auth to atlas_app');
  const db = (await client.query('select current_database() as name')).rows[0].name;
  await client.query(`grant connect on database ${pg.escapeIdentifier(db)} to atlas_app`);
}

async function status(client) {
  await ensureMeta(client);
  const { rows } = await client.query('select version, applied_at from atlas_meta.schema_migrations order by version');
  if (rows.length === 0) console.log('No migrations applied.');
  for (const row of rows) console.log(`${row.applied_at.toISOString()}  ${row.version}`);
}

function assertDestructiveAllowed(action) {
  const { host } = adminConnection();
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Refusing to ${action}: NODE_ENV is "production".`);
  }
  if (!isLocalHost(host) && process.env.ATLAS_ALLOW_REMOTE_DEMO !== 'true') {
    throw new Error(
      `Refusing to ${action} on non-local host "${host}". Demo data and resets are for local databases. ` +
        'Set ATLAS_ALLOW_REMOTE_DEMO=true only for a disposable demo database.',
    );
  }
}

async function reset(client) {
  assertDestructiveAllowed('reset the database');
  const foreign = await nonDemoWorkspaceCount(client);
  if (foreign > 0) {
    throw new Error(
      `Refusing to reset: the database contains ${foreign} workspace(s) that are not demo data (see "npm run workspace:list"). ` +
        'Run "npm run db:migrate" and "npm run db:seed" instead, which leave them alone.',
    );
  }
  const localAccounts = await countLocalAccounts(client);
  if (localAccounts > 0 && !process.argv.includes('--drop-local-accounts')) {
    throw new Error(
      `Refusing to reset: the database has ${localAccounts} local account(s) (see "npm run user:list") that a reset would delete. ` +
        'Run "npm run db:migrate" and "npm run db:seed" instead, which keep them, or "npm run db:reset -- --drop-local-accounts" to delete them too.',
    );
  }
  await client.query('drop schema if exists atlas_meta cascade');
  await client.query('drop schema if exists app cascade');
  await client.query('drop schema if exists public cascade');
  // Only drop `auth` when it is our own shim (it then has no Supabase tables).
  const supabaseAuth = (await client.query("select to_regclass('auth.identities') as t")).rows[0].t !== null;
  if (!supabaseAuth) await client.query('drop schema if exists auth cascade');
  await client.query('create schema public');
  console.log('Dropped application schemas.');
  await migrate(client);
  await seed(client);
}

async function nonDemoWorkspaceCount(client) {
  const exists = (await client.query("select to_regclass('public.workspaces') as t")).rows[0].t !== null;
  if (!exists) return 0;
  return Number((await client.query('select count(*) as n from public.workspaces where not is_demo')).rows[0].n);
}

/** Spanish title, description and step notes of a seeded path (notes are keyed by lesson slug). */
function pathTranslations(path) {
  if (!path.es) return {};
  const notes = Object.fromEntries(path.steps.filter((step) => step.noteEs).map((step) => [step.lesson, step.noteEs]));
  return { es: { ...path.es, ...(Object.keys(notes).length ? { notes } : {}) } };
}

async function seed(client) {
  assertDestructiveAllowed('load demo data');
  const { users, workspaces, DEMO_EMAIL_DOMAIN } = await import('../db/seed/demo-data.mjs');
  const demoPassword = requireEnv('DEMO_USER_PASSWORD');
  if (demoPassword.length < 12) throw new Error('DEMO_USER_PASSWORD must be at least 12 characters.');
  const contentRoot = join(repoRoot, 'content', 'learning');
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];

  await inTransaction(client, async () => {
    // Local accounts are not demo data: keep their memberships across the reload.
    const localMemberships = await captureLocalMemberships(client);
    // Idempotent: remove previous demo data first (cascades to everything scoped to it).
    await client.query('delete from public.workspaces where is_demo');
    await client.query('delete from auth.users where email like $1', [`%@${DEMO_EMAIL_DOMAIN}`]);

    const userIds = new Map();
    const passwordHash = hashPassword(demoPassword);
    for (const user of users) {
      const { id } = await one('insert into auth.users (email, encrypted_password) values ($1, $2) returning id', [
        user.email,
        passwordHash,
      ]);
      await client.query(
        'insert into public.profiles (id, display_name, career_stage, is_demo) values ($1, $2, $3, true)',
        [id, user.displayName, user.careerStage],
      );
      userIds.set(user.key, id);
    }

    for (const ws of workspaces) {
      const { id: workspaceId } = await one(
        `insert into public.workspaces (slug, name, description, discipline, is_demo)
         values ($1, $2, $3, $4, true) returning id`,
        [ws.slug, ws.name, ws.description, ws.discipline],
      );
      for (const member of ws.members) {
        await client.query('insert into public.workspace_memberships (workspace_id, user_id, role) values ($1, $2, $3)', [
          workspaceId,
          userIds.get(member.user),
          member.role,
        ]);
      }
      const curator = userIds.get(ws.members.find((m) => m.role === 'pi').user);

      for (const project of ws.projects) {
        const { id: projectId } = await one(
          `insert into public.projects (workspace_id, slug, name, summary, visibility, status, is_demo, created_by)
           values ($1, $2, $3, $4, $5, $6, true, $7) returning id`,
          [workspaceId, project.slug, project.name, project.summary, project.visibility, project.status, curator],
        );
        for (const member of project.members) {
          await client.query(
            'insert into public.project_memberships (project_id, workspace_id, user_id, role) values ($1, $2, $3, $4)',
            [projectId, workspaceId, userIds.get(member.user), member.role],
          );
        }
      }

      // Demo content is seeded as 'draft': nobody has reviewed it yet.
      const entityIds = new Map();
      for (const entity of ws.entities) {
        const { id } = await one(
          `insert into public.entities (workspace_id, type, slug, title, summary, tags, access, review_status, origin, is_demo, created_by,
                                        translations)
           values ($1, $2, $3, $4, $5, $6, $7, 'draft', 'demo_seed', true, $8, $9) returning id`,
          [
            workspaceId,
            entity.type,
            entity.slug,
            entity.title,
            entity.summary,
            entity.tags,
            entity.access ?? 'workspace',
            curator,
            JSON.stringify(entity.es ? { es: entity.es } : {}),
          ],
        );
        entityIds.set(entity.slug, id);
      }
      const entityId = (slug) => {
        if (!entityIds.has(slug)) throw new Error(`Seed: unknown entity "${slug}" in workspace ${ws.slug}`);
        return entityIds.get(slug);
      };

      for (const rel of ws.relationships) {
        await client.query(
          `insert into public.relationships (workspace_id, source_id, target_id, type, access, review_status, origin, rationale, is_demo, created_by)
           values ($1, $2, $3, $4, $5, 'draft', 'demo_seed', $6, true, $7)`,
          [workspaceId, entityId(rel.source), entityId(rel.target), rel.type, rel.access ?? 'workspace', rel.rationale, curator],
        );
      }

      const lessonIds = new Map();
      for (const entry of ws.lessons) {
        const lesson = loadLesson(contentRoot, entry.slug);
        const { id: lessonId } = await one(
          `insert into public.lessons (workspace_id, slug, title, summary, concept_id, level, estimated_minutes, widget_key,
                                       access, review_status, origin, is_demo, current_version, created_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', 'demo_seed', true, 1, $10) returning id`,
          [
            workspaceId,
            lesson.slug,
            lesson.title,
            lesson.summary,
            entityId(entry.concept.slug),
            lesson.level,
            lesson.estimatedMinutes,
            lesson.widgetKey,
            entry.access ?? 'workspace',
            curator,
          ],
        );
        await client.query(
          `insert into public.lesson_versions (lesson_id, workspace_id, version, body, content_license, source_note, created_by)
           values ($1, $2, 1, $3, $4, $5, $6)`,
          [lessonId, workspaceId, JSON.stringify(lesson.body), lesson.license, `content/learning/lessons/${lesson.slug}.md`, curator],
        );
        lessonIds.set(lesson.slug, lessonId);
      }

      for (const path of ws.paths) {
        const { id: pathId } = await one(
          `insert into public.learning_paths (workspace_id, slug, title, description, access, review_status, is_demo, created_by, translations)
           values ($1, $2, $3, $4, $5, 'draft', true, $6, $7) returning id`,
          [workspaceId, path.slug, path.title, path.description, path.access, curator, JSON.stringify(pathTranslations(path))],
        );
        let position = 1;
        for (const step of path.steps) {
          await client.query(
            'insert into public.path_steps (path_id, workspace_id, lesson_id, position, note) values ($1, $2, $3, $4, $5)',
            [pathId, workspaceId, lessonIds.get(step.lesson), position++, step.note],
          );
        }
      }
      // Synthetic bibliographic records (see db/seed/demo-publications.mjs).
      const publicationIds = new Map();
      for (const record of ws.publications ?? []) {
        const { id } = await one(
          `insert into public.publications (workspace_id, title, type, published_on, date_precision, venue, doi,
                                            group_relation, source, source_note, is_demo, created_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, 'synthetic', 'db/seed/demo-publications.mjs', true, $9) returning id`,
          [workspaceId, record.title, record.type, record.date, record.precision, record.venue, record.doi, record.relation, curator],
        );
        publicationIds.set(record.key, id);
        let authorPosition = 1;
        for (const author of record.authors) {
          await client.query(
            'insert into public.publication_authors (publication_id, workspace_id, position, display_name, affiliation) values ($1, $2, $3, $4, $5)',
            [id, workspaceId, authorPosition++, author.name, author.affiliation],
          );
        }
      }
      for (const record of ws.publications ?? []) {
        if (!record.versionOf) continue;
        if (!publicationIds.has(record.versionOf)) throw new Error(`Seed: unknown publication "${record.versionOf}" in workspace ${ws.slug}`);
        await client.query('update public.publications set version_of = $1 where id = $2', [
          publicationIds.get(record.versionOf),
          publicationIds.get(record.key),
        ]);
      }
      console.log(`  seeded workspace ${ws.slug}`);
    }

    const skipped = await restoreLocalMemberships(client, localMemberships);
    if (localMemberships.length > 0) {
      console.log(`  kept ${localMemberships.length - skipped.length} membership(s) of local accounts`);
    }
    for (const row of skipped) console.log(`  dropped a local account's membership in "${row.workspace}": that workspace is no longer in the demo data`);
  });
  console.log(`Synthetic demo data loaded (${users.length} demo accounts, ${workspaces.length} workspaces).`);
}

const commands = { migrate, seed, reset, status };
const command = commands[process.argv[2]];
if (!command) {
  console.error('Usage: node scripts/db.mjs <migrate|seed|reset|status>');
  process.exit(2);
}

withClient(command).catch((error) => {
  console.error(`db ${process.argv[2]} failed: ${error.message}`);
  process.exit(1);
});
