import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seed } from '../support/seed-facts';
import { become, connect, count, expectRefused, inCleanTransaction, loadFixtures, resetRole, type Fixtures } from './helpers';

/**
 * Tests of the publication catalog (migration 0009): who can read which
 * records, that application users cannot write them, and the integrity rules
 * for DOIs and versions. Every test is rolled back.
 */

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
const anyPublication = async (workspace: string) => {
  await resetRole(admin);
  return (await admin.query<{ id: string }>('select id from public.publications where workspace_id = $1 and version_of is null order by published_on limit 1', [workspace])).rows[0]!.id;
};
const INSERT = `insert into public.publications (workspace_id, title, type, published_on, doi, source, version_of)
                values ($1, $2, 'journal_article', '2020-01-01', $3, 'manual', $4) returning id`;

describe('reading the catalog', () => {
  it('shows members the records of their own workspace only', async () => {
    await inCleanTransaction(admin, async () => {
      await as(f.users.northStudent);
      expect(await count(admin, 'select 1 from public.publications')).toBe(seed.north.publications.records);
      expect(await count(admin, 'select 1 from public.publications where workspace_id = $1', [f.workspaces.harbor])).toBe(0);
      expect(await count(admin, 'select 1 from public.publication_authors where workspace_id = $1', [f.workspaces.harbor])).toBe(0);

      await as(f.users.harborPi);
      expect(await count(admin, 'select 1 from public.publications')).toBe(3);
      expect(await count(admin, 'select 1 from public.publication_authors where workspace_id = $1', [f.workspaces.north])).toBe(0);
    });
  });

  it('shows guests and signed-out callers nothing of a workspace catalog', async () => {
    await inCleanTransaction(admin, async () => {
      // The visitor is a guest in the materials workspace and a member of the biophysics one.
      await as(f.users.visitor);
      expect(await count(admin, 'select 1 from public.publications where workspace_id = $1', [f.workspaces.north])).toBe(0);
      expect(await count(admin, 'select 1 from public.publication_authors where workspace_id = $1', [f.workspaces.north])).toBe(0);
      expect(await count(admin, 'select 1 from public.publications where workspace_id = $1', [f.workspaces.harbor])).toBe(3);
      await as(null);
      expect(await count(admin, 'select 1 from public.publications')).toBe(0);
      expect(await count(admin, 'select 1 from public.publication_authors')).toBe(0);
    });
  });

  it('shows a guest a record only once it is shared with guests, with its authors', async () => {
    await inCleanTransaction(admin, async () => {
      const id = await anyPublication(f.workspaces.north);
      await admin.query("update public.publications set access = 'guest_shared' where id = $1", [id]);
      await as(f.users.visitor);
      expect(await count(admin, 'select 1 from public.publications where workspace_id = $1', [f.workspaces.north])).toBe(1);
      expect(await count(admin, 'select 1 from public.publication_authors where publication_id = $1', [id])).toBeGreaterThan(0);
    });
  });
});

describe('writing the catalog', () => {
  it('is closed to application users, including the PI', async () => {
    await inCleanTransaction(admin, async () => {
      const id = await anyPublication(f.workspaces.north);
      await as(f.users.northPi);
      await expectRefused(admin, INSERT, [f.workspaces.north, 'Inserted by an application user', null, null], ['42501']);
      await expectRefused(admin, "update public.publications set group_relation = 'group_led' where id = $1", [id], ['42501']);
      await expectRefused(admin, 'delete from public.publications where id = $1', [id], ['42501']);
      await expectRefused(admin, "update public.publication_authors set display_name = 'Someone else' where publication_id = $1", [id], ['42501']);
      await expectRefused(
        admin,
        "insert into public.publication_authors (publication_id, workspace_id, position, display_name) values ($1, $2, 99, 'Added author')",
        [id, f.workspaces.north],
        ['42501'],
      );
    });
  });
});

describe('integrity of records', () => {
  it('stores one record per DOI in a workspace, in normalized form', async () => {
    await inCleanTransaction(admin, async () => {
      await admin.query(INSERT, [f.workspaces.north, 'First record with this DOI', '10.5555/atlas-test.1', null]);
      await expectRefused(admin, INSERT, [f.workspaces.north, 'Second record with this DOI', '10.5555/atlas-test.1', null], ['23505']);
      await expectRefused(admin, INSERT, [f.workspaces.north, 'Upper case DOI', '10.5555/ATLAS-TEST.2', null], ['23514']);
      await expectRefused(admin, INSERT, [f.workspaces.north, 'Resolver prefix', 'https://doi.org/10.5555/atlas-test.3', null], ['23514']);
      // The same DOI may be catalogued by another workspace.
      expect((await admin.query(INSERT, [f.workspaces.harbor, 'Same DOI elsewhere', '10.5555/atlas-test.1', null])).rowCount).toBe(1);
    });
  });

  it('keeps versions inside one workspace and one level deep', async () => {
    await inCleanTransaction(admin, async () => {
      const north = await anyPublication(f.workspaces.north);
      await expectRefused(admin, INSERT, [f.workspaces.harbor, 'Version of a record of another workspace', null, north], ['23503']);
      const version = (await admin.query<{ id: string }>(INSERT, [f.workspaces.north, 'An earlier version of the record', null, north])).rows[0]!.id;
      await expectRefused(admin, INSERT, [f.workspaces.north, 'A version of a version', null, version], ['23514']);
      await expectRefused(admin, 'update public.publications set version_of = $1 where id = $2', [version, north], ['23514']);
      await expectRefused(admin, 'update public.publications set version_of = id where id = $1', [version], ['23514']);
      // Deleting the published record keeps the earlier version as a work of its own.
      await admin.query('delete from public.publications where id = $1', [north]);
      expect((await admin.query('select version_of, workspace_id from public.publications where id = $1', [version])).rows[0]).toEqual({
        version_of: null,
        workspace_id: f.workspaces.north,
      });
    });
  });

  it('matches the documented shape of the synthetic set', async () => {
    await inCleanTransaction(admin, async () => {
      const { rows } = await admin.query(
        `select count(*)::int as records, count(*) filter (where version_of is null)::int as works, count(doi)::int as with_doi,
                count(*) filter (where group_relation = 'unverified')::int as unverified,
                min(extract(year from published_on))::int as first_year, max(extract(year from published_on))::int as last_year,
                bool_and(is_demo and source = 'synthetic' and (doi is null or doi like '10.5555/%')) as all_synthetic
         from public.publications where workspace_id = $1`,
        [f.workspaces.north],
      );
      const p = seed.north.publications;
      expect(rows[0]).toEqual({ records: p.records, works: p.works, with_doi: p.withDoi, unverified: p.unverified, first_year: p.firstYear, last_year: p.lastYear, all_synthetic: true });
    });
  });
});
