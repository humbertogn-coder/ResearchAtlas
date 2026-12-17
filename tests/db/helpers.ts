import pg from 'pg';
import { expect } from 'vitest';
import { adminConnection, appConnection, demo, workspaces } from '../support/env';

export type DemoUser = keyof typeof demo;

export interface Fixtures {
  users: Record<DemoUser, string>;
  workspaces: { north: string; harbor: string };
  lessons: { northGuestShared: string; northDft: string; northKmc: string; harborMd: string };
  entities: { northDft: string; northPython: string; harborMd: string };
  projects: { northOpen: string; northRestricted: string; harborOpen: string };
  paths: { north: string; harbor: string };
}

export async function connect(kind: 'admin' | 'app'): Promise<pg.Client> {
  const client = new pg.Client(kind === 'admin' ? adminConnection() : appConnection());
  await client.connect();
  return client;
}

/** Look up the ids of the seeded demo records (as admin, bypassing RLS). */
export async function loadFixtures(admin: pg.Client): Promise<Fixtures> {
  const one = async (sql: string, params: unknown[]): Promise<string> => {
    const { rows } = await admin.query<{ id: string }>(sql, params);
    if (rows.length !== 1) throw new Error(`Fixture lookup expected 1 row, got ${rows.length}: ${sql} ${JSON.stringify(params)}. Run "npm run db:reset".`);
    return rows[0]!.id;
  };
  const user = (email: string) => one('select id from auth.users where email = $1', [email]);
  const workspace = (slug: string) => one('select id from public.workspaces where slug = $1', [slug]);
  const north = await workspace(workspaces.north);
  const harbor = await workspace(workspaces.harbor);
  const scoped = (table: string) => (ws: string, slug: string) =>
    one(`select id from public.${table} where workspace_id = $1 and slug = $2`, [ws, slug]);
  const lesson = scoped('lessons');
  const entity = scoped('entities');
  const project = scoped('projects');
  const path = scoped('learning_paths');

  return {
    users: {
      northOwner: await user(demo.northOwner),
      northPi: await user(demo.northPi),
      northStudent: await user(demo.northStudent),
      visitor: await user(demo.visitor),
      harborPi: await user(demo.harborPi),
      harborStudent: await user(demo.harborStudent),
    },
    workspaces: { north, harbor },
    lessons: {
      northGuestShared: await lesson(north, 'python-and-linux-first-steps'),
      northDft: await lesson(north, 'dft-basics'),
      northKmc: await lesson(north, 'kmc-event-selection'),
      harborMd: await lesson(harbor, 'md-time-step'),
    },
    entities: {
      northDft: await entity(north, 'density-functional-theory'),
      northPython: await entity(north, 'python-basics'),
      harborMd: await entity(harbor, 'molecular-dynamics'),
    },
    projects: {
      northOpen: await project(north, 'ion-transport-barriers'),
      northRestricted: await project(north, 'restricted-screening-study'),
      harborOpen: await project(harbor, 'membrane-permeation'),
    },
    paths: {
      north: await path(north, 'computational-materials-onboarding'),
      harbor: await path(harbor, 'md-foundations'),
    },
  };
}

/**
 * Run `fn` in a transaction that is always rolled back, so tests never change
 * the database. Inside, use `become` to act as a signed-in user exactly the
 * way the web app does (role `authenticated` plus request.jwt.claims).
 */
export async function inRolledBackTransaction(client: pg.Client, fn: () => Promise<void>): Promise<void> {
  await client.query('begin');
  try {
    await fn();
  } finally {
    await client.query('rollback');
  }
}

/**
 * Like inRolledBackTransaction, for the admin connection, but first removes
 * activity that manual use or the API and end-to-end tests leave behind
 * (lesson progress, review decisions, citation checks, audit events, review statuses,
 * local accounts added with `npm run user:add`, private workspaces added with
 * `npm run workspace:add`). The cleanup happens inside the
 * transaction and is rolled back with it, so the tests see the seed state
 * without changing the database.
 */
export async function inCleanTransaction(admin: pg.Client, fn: () => Promise<void>): Promise<void> {
  await inRolledBackTransaction(admin, async () => {
    await admin.query("delete from auth.users where right(email, length('@atlas-demo.example')) <> '@atlas-demo.example'");
    await admin.query('delete from public.workspaces where not is_demo');
    await admin.query('delete from public.lesson_progress');
    await admin.query('delete from public.review_decisions');
    await admin.query('delete from public.reference_checks');
    await admin.query('delete from public.audit_events');
    for (const table of ['entities', 'relationships']) {
      await admin.query(`update public.${table} set review_status = 'draft', reviewed_by = null, reviewed_at = null where review_status <> 'draft'`);
    }
    await admin.query(
      "update public.lessons set review_status = 'draft', reviewed_by = null, reviewed_at = null, reviewed_version = null where review_status <> 'draft'",
    );
    await fn();
  });
}

export async function become(client: pg.Client, userId: string | null): Promise<void> {
  await client.query('set local role authenticated');
  await client.query("select set_config('request.jwt.claims', $1, true)", [
    userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : '',
  ]);
}

/** Return to the connection's own login role inside the transaction. */
export async function resetRole(client: pg.Client): Promise<void> {
  await client.query('reset role');
  await client.query("select set_config('request.jwt.claims', '', true)");
}

export async function count(client: pg.Client, sql: string, params: unknown[] = []): Promise<number> {
  const { rows } = await client.query<{ n: string }>(`select count(*) as n from (${sql}) q`, params);
  return Number(rows[0]!.n);
}

/**
 * Assert that a statement is refused with one of the given SQLSTATE codes.
 * A savepoint keeps the surrounding transaction usable afterwards.
 *   42501 insufficient_privilege (missing grant or row-level security)
 *   23503 foreign_key_violation   23514 check_violation   23001 restrict_violation
 */
export async function expectRefused(client: pg.Client, sql: string, params: unknown[], codes: string[]): Promise<void> {
  await client.query('savepoint refused');
  let code: string | undefined;
  try {
    await client.query(sql, params);
    code = 'statement succeeded';
  } catch (error) {
    code = (error as { code?: string }).code;
  }
  await client.query('rollback to savepoint refused');
  expect(codes, `${sql} -> ${code}`).toContain(code);
}
