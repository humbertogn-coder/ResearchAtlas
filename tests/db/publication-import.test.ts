import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { upsertLocalAccount } from '../../scripts/lib/local-accounts.mjs';
import { hashPassword } from '../../scripts/lib/password.mjs';
import {
  importPublications,
  listLocalWorkspaces,
  parseCsv,
  saveLocalWorkspace,
  validatePublicationRows,
} from '../../scripts/lib/publication-import.mjs';
import { workspaces } from '../support/env';
import { become, connect, count, inCleanTransaction, loadFixtures, resetRole, type Fixtures } from './helpers';

/**
 * Tests of private workspaces and of importing publication metadata from a CSV
 * file (scripts/lib/publication-import.mjs, ADR 0018). The fixture file and
 * every record here are invented. Every test is rolled back.
 */

const FIXTURE = readFileSync(join(process.cwd(), 'tests', 'fixtures', 'publications-import.csv'), 'utf8');
const OWNER = 'private.owner@example.org';
const SLUG = 'private-test-group';

let admin: pg.Client;
let f: Fixtures;

beforeAll(async () => {
  admin = await connect('admin');
  f = await loadFixtures(admin);
});

afterAll(async () => {
  await admin?.end();
});

const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);
const csv = (text: string) => validatePublicationRows(parseCsv(text));
const fixtureRows = () => csv(FIXTURE).rows;

async function privateWorkspace(): Promise<{ workspaceId: string; ownerId: string }> {
  const { userId } = await upsertLocalAccount(admin, {
    email: OWNER,
    displayName: 'Private Owner',
    workspaceSlug: workspaces.north,
    role: 'member',
    passwordHash: hashPassword('a long test passphrase'),
  });
  const { workspaceId } = await saveLocalWorkspace(admin, { slug: SLUG, name: 'Private test group', ownerEmail: OWNER });
  return { workspaceId, ownerId: userId };
}

const importInto = (rows = fixtureRows(), workspaceSlug = SLUG) => importPublications(admin, { workspaceSlug, rows, sourceNote: 'Imported from a test file.' });

const visibleTo = async (userId: string, sql: string, params: unknown[] = []) => {
  await resetRole(admin);
  await become(admin, userId);
  const n = await count(admin, sql, params);
  await resetRole(admin);
  return n;
};

describe('reading the CSV file', () => {
  it('handles quotes, commas, quoted line breaks, a byte order mark and CRLF', () => {
    const parsed = parseCsv('\uFEFFtitle,year\r\n"A, B",2020\r\n"Say ""hi""\nagain",2021\r\n\r\n');
    expect(parsed.header).toEqual(['title', 'year']);
    expect(parsed.records).toEqual([
      { line: 2, cells: ['A, B', '2020'] },
      { line: 3, cells: ['Say "hi"\nagain', '2021'] },
    ]);
    expect(() => parseCsv('title,year\n"open,2020\n')).toThrow(/quoted field that starts on line 2/);
    expect(() => parseCsv('')).toThrow(/empty/);
  });

  it('normalizes the fixture records', () => {
    const { rows, problems, warnings } = csv(FIXTURE);
    expect(problems).toEqual([]);
    expect(warnings).toEqual([]);
    expect(rows.map((r) => [r.line, r.doi, r.type, r.publishedOn, r.precision])).toEqual([
      [2, '10.5555/import.001', 'journal_article', '2024-01-01', 'year'],
      [3, '10.5555/import.002', 'journal_article', '2023-01-01', 'year'],
      [4, null, 'preprint', '2025-01-01', 'year'],
      [5, '10.5555/import.004', 'thesis', '2019-01-01', 'year'],
    ]);
    expect(rows[0]!.authors).toEqual(['A. Example', 'B. Sample']);
    expect(rows[1]!.authors).toBeNull();
    expect(rows[3]!.title).toBe('Invented thesis about "quoted" words across two lines');
  });

  it('reports every problem with its line and imports nothing', () => {
    const { problems } = csv(
      [
        'title,year,doi,type,group_relation,date',
        'Ok title one,2020,10.5555/a,journal_article,,',
        'x,2020,,journal_article,,',
        'Bad year,20,,journal_article,,',
        'Bad doi,2020,not-a-doi,journal_article,,',
        'Same doi,2021,10.5555/A,journal_article,,',
        'Bad type,2020,,poster,,',
        'Bad relation,2020,,journal_article,ours,',
        'Date mismatch,2020,,journal_article,,2021-05',
        'Impossible date,,,journal_article,,2021-02-30',
        'Too few fields,2020',
        'No doi twin,2020,,journal_article,,',
        'no DOI twin,2022,,journal_article,,',
      ].join('\n'),
    );
    expect(problems).toEqual([
      'Line 3: the title must have 3 to 500 characters.',
      'Line 4: year "20" is not a four-digit year.',
      'Line 5: "not-a-doi" is not a DOI.',
      'Line 6: DOI 10.5555/a is also on line 2.',
      'Line 7: type "poster" is not one of journal_article, preprint, conference_paper, thesis, book_chapter, other.',
      'Line 8: group_relation "ours" is not one of group_led, collaboration, prior_affiliation, unverified.',
      'Line 9: year 2020 does not match date 2021-05.',
      'Line 10: date "2021-02-30" does not exist.',
      'Line 11: 2 fields, the header has 6.',
      'Line 13: the same title is on line 12 and one of them has no DOI to tell them apart.',
    ]);
    expect(csv('name,year\nA title,2020').problems[0]).toMatch(/Unknown column\(s\): name/);
    expect(csv('title,year\n').problems).toEqual(['The file has a header and no records.']);
  });

  it('warns about one title with two DOIs and keeps both', () => {
    const { rows, problems, warnings } = csv('title,year,doi\nA shared title,2020,10.5555/x1\nA Shared Title!,2021,10.5555/x2');
    expect(problems).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(warnings[0]).toMatch(/Lines 2 and 3 have the same title/);
  });
});

describe('private workspaces', () => {
  it('are created for a local account, which becomes the owner, and only members see them', async () => {
    await asAdmin(async () => {
      const { workspaceId, ownerId } = await privateWorkspace();
      const row = (await admin.query('select is_demo, name from public.workspaces where id = $1', [workspaceId])).rows[0];
      expect(row).toEqual({ is_demo: false, name: 'Private test group' });
      const role = (await admin.query('select role from public.workspace_memberships where workspace_id = $1 and user_id = $2', [workspaceId, ownerId])).rows[0];
      expect(role).toEqual({ role: 'owner' });
      expect(await visibleTo(ownerId, 'select 1 from public.workspaces where id = $1', [workspaceId])).toBe(1);
      expect(await visibleTo(f.users.northPi, 'select 1 from public.workspaces where id = $1', [workspaceId])).toBe(0);
      expect(await listLocalWorkspaces(admin)).toMatchObject([{ slug: SLUG, members: 1, publications: 0 }]);

      const again = await saveLocalWorkspace(admin, { slug: SLUG, name: 'Renamed group', ownerEmail: OWNER });
      expect(again).toEqual({ workspaceId, created: false });
      expect(await count(admin, 'select 1 from public.audit_events where action = $1', ['workspaces.saved_locally'])).toBe(2);
    });
  });

  it('refuse demo owners, demo slugs, unknown owners and bad slugs', async () => {
    await asAdmin(async () => {
      await privateWorkspace();
      await expect(saveLocalWorkspace(admin, { slug: 'other-group', name: 'X', ownerEmail: 'pi.north@atlas-demo.example' })).rejects.toThrow(/Demo accounts/);
      await expect(saveLocalWorkspace(admin, { slug: workspaces.north, name: 'X', ownerEmail: OWNER })).rejects.toThrow(/demo workspace/);
      await expect(saveLocalWorkspace(admin, { slug: 'other-group', name: 'X', ownerEmail: 'nobody@example.org' })).rejects.toThrow(/No account/);
      await expect(saveLocalWorkspace(admin, { slug: 'Bad Slug', name: 'X', ownerEmail: OWNER })).rejects.toThrow(/slug/);
      await expect(saveLocalWorkspace(admin, { slug: 'other-group', name: ' ', ownerEmail: OWNER })).rejects.toThrow(/1 to 160/);
    });
  });
});

describe('importing publications', () => {
  it('loads the file into the private workspace, visible to its members only', async () => {
    await asAdmin(async () => {
      const { workspaceId, ownerId } = await privateWorkspace();
      expect(await importInto()).toEqual({ created: 4, updated: 0, unchanged: 0, untouched: 0 });

      const { rows } = await admin.query(
        `select title, doi, type, group_relation, source, source_note, is_demo, review_status, date_precision
         from public.publications where workspace_id = $1 order by title`,
        [workspaceId],
      );
      expect(rows).toHaveLength(4);
      for (const row of rows) {
        expect(row).toMatchObject({ group_relation: 'unverified', source: 'file', source_note: 'Imported from a test file.', is_demo: false, review_status: 'draft', date_precision: 'year' });
      }
      expect(await count(admin, 'select 1 from public.publication_authors where workspace_id = $1', [workspaceId])).toBe(2);
      expect(await count(admin, 'select 1 from public.audit_events where action = $1 and workspace_id = $2', ['publications.imported_from_file', workspaceId])).toBe(1);

      expect(await visibleTo(ownerId, 'select 1 from public.publications where workspace_id = $1', [workspaceId])).toBe(4);
      expect(await visibleTo(ownerId, 'select 1 from public.publication_authors where workspace_id = $1', [workspaceId])).toBe(2);
      for (const demoUser of [f.users.northPi, f.users.northStudent, f.users.visitor, f.users.harborPi]) {
        expect(await visibleTo(demoUser, 'select 1 from public.publications where workspace_id = $1', [workspaceId])).toBe(0);
        expect(await visibleTo(demoUser, 'select 1 from public.publication_authors where workspace_id = $1', [workspaceId])).toBe(0);
      }
    });
  });

  it('changes nothing when the same file is imported again', async () => {
    await asAdmin(async () => {
      const { workspaceId } = await privateWorkspace();
      await importInto();
      const before = (await admin.query('select id, updated_at from public.publications where workspace_id = $1 order by id', [workspaceId])).rows;
      expect(await importInto()).toEqual({ created: 0, updated: 0, unchanged: 4, untouched: 0 });
      expect((await admin.query('select id, updated_at from public.publications where workspace_id = $1 order by id', [workspaceId])).rows).toEqual(before);
    });
  });

  it('updates matched records, keeps what an empty cell does not say, and leaves records missing from the file alone', async () => {
    await asAdmin(async () => {
      const { workspaceId } = await privateWorkspace();
      await importInto();
      const changed = csv(
        [
          'title,year,doi,type,authors,group_relation',
          // Same DOI, corrected title, a relation recorded by a person, no authors given.
          '"Invented study of ion pairing in a fictional solvent (corrected)",2024,10.5555/import.001,journal_article,,group_led',
          // The preprint gets a DOI: matched by its title, not duplicated.
          '"Invented preprint on a fictional catalyst",2025,10.5555/import.003,preprint,C. Third,',
          // New record.
          '"Another invented article",2022,10.5555/import.005,journal_article,,',
        ].join('\n'),
      ).rows;
      expect(await importInto(changed)).toEqual({ created: 1, updated: 2, unchanged: 0, untouched: 2 });

      const one = (await admin.query("select id, title, group_relation from public.publications where doi = '10.5555/import.001' and workspace_id = $1", [workspaceId])).rows[0];
      expect(one).toMatchObject({ title: 'Invented study of ion pairing in a fictional solvent (corrected)', group_relation: 'group_led' });
      const authors = (await admin.query('select display_name from public.publication_authors where publication_id = $1 order by position', [one.id])).rows;
      expect(authors.map((a) => a.display_name)).toEqual(['A. Example', 'B. Sample']);

      expect(await count(admin, 'select 1 from public.publications where workspace_id = $1', [workspaceId])).toBe(5);
      const preprint = (await admin.query("select doi from public.publications where title = 'Invented preprint on a fictional catalyst' and workspace_id = $1", [workspaceId])).rows;
      expect(preprint).toEqual([{ doi: '10.5555/import.003' }]);

      // An empty group_relation cell keeps the recorded relation.
      const again = csv('title,year,doi,group_relation\n"Invented study of ion pairing in a fictional solvent (corrected)",2024,10.5555/import.001,').rows;
      expect(await importInto(again)).toMatchObject({ unchanged: 1 });
      expect((await admin.query("select group_relation from public.publications where doi = '10.5555/import.001'")).rows[0]).toEqual({ group_relation: 'group_led' });
    });
  });

  it('refuses demo workspaces and unknown workspaces, and writes nothing there', async () => {
    await asAdmin(async () => {
      await privateWorkspace();
      const before = await count(admin, 'select 1 from public.publications');
      await expect(importInto(fixtureRows(), workspaces.north)).rejects.toThrow(/demo workspace/);
      await expect(importInto(fixtureRows(), 'no-such-group')).rejects.toThrow(/No workspace/);
      expect(await count(admin, 'select 1 from public.publications')).toBe(before);
    });
  });

  it('keeps the demo seed state for the other tests', async () => {
    await asAdmin(async () => {
      expect(await count(admin, 'select 1 from public.workspaces where not is_demo')).toBe(0);
      expect(await count(admin, 'select 1 from public.publications where not is_demo')).toBe(0);
    });
  });
});
