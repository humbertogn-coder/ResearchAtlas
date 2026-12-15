import { beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/** HTTP-level tests of the publication catalog. Read-only: nothing is changed. */

let student: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;

type Row = { id: string; title: string; year: number; versionOf: string | null; doi: string | null; authors: { name: string }[] };

beforeAll(async () => {
  [student, visitor, harborPi] = await Promise.all([signedIn(demo.northStudent), signedIn(demo.visitor), signedIn(demo.harborPi)]);
  const northWorkspaceId = (await student.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
});

describe('publication catalog', () => {
  it('lists the records of the active workspace, newest first, with coverage', async () => {
    const response = await student.get('/api/v1/publications');
    expect(response.status).toBe(200);
    const p = seed.north.publications;
    expect(response.json.total).toBe(p.records);
    const rows = response.json.publications as Row[];
    expect(rows).toHaveLength(p.records);
    expect(rows.map((r) => r.year)).toEqual([...rows.map((r) => r.year)].sort((a, b) => b - a));
    expect(rows.every((r) => r.authors.length > 0)).toBe(true);

    const coverage = response.json.coverage;
    expect(coverage).toMatchObject({ records: p.records, works: p.works, withDoi: p.withDoi, unverifiedRelation: p.unverified });
    const byYear = coverage.worksByYear as { year: number; count: number }[];
    expect(byYear[0]!.year).toBe(p.firstYear);
    expect(byYear.at(-1)!.year).toBe(p.lastYear);
    expect(byYear).toHaveLength(p.lastYear - p.firstYear + 1);
    expect(byYear.reduce((sum, entry) => sum + entry.count, 0)).toBe(p.works);
    // Years without works are present as zero.
    expect(byYear.find((entry) => entry.year === 2018)).toEqual({ year: 2018, count: 0 });
    // A preprint and its article are two records of one work.
    expect(rows.filter((r) => r.year === 2022)).toHaveLength(4);
    expect(byYear.find((entry) => entry.year === 2022)!.count).toBe(3);
  });

  it('filters by year and pages, and validates the query', async () => {
    const year = (await student.get('/api/v1/publications?year=2019')).json;
    expect(year.total).toBe(3);
    expect((year.publications as Row[]).every((r) => r.year === 2019)).toBe(true);

    const first = (await student.get('/api/v1/publications?limit=5')).json;
    const second = (await student.get('/api/v1/publications?limit=5&offset=5')).json;
    expect(first.publications).toHaveLength(5);
    expect(second.total).toBe(seed.north.publications.records);
    const ids = new Set([...first.publications, ...second.publications].map((r: Row) => r.id));
    expect(ids.size).toBe(10);

    expect((await student.get('/api/v1/publications?limit=1000')).status).toBe(400);
    expect((await student.get('/api/v1/publications?year=soon')).status).toBe(400);
    expect((await student.get('/api/v1/publications?offset=-1')).status).toBe(400);
  });

  it('returns one record with its authors and versions', async () => {
    const rows = (await student.get('/api/v1/publications')).json.publications as Row[];
    const preprint = rows.find((r) => r.versionOf !== null && r.year === 2022)!;
    const detail = (await student.get(`/api/v1/publications/${preprint.id}`)).json.publication;
    expect(detail.publishedVersion).toMatchObject({ id: preprint.versionOf, type: 'journal_article' });
    expect(detail.source).toBe('synthetic');
    expect(detail.authors.map((a: { position: number }) => a.position)).toEqual([1, 2, 3]);

    const article = (await student.get(`/api/v1/publications/${preprint.versionOf}`)).json.publication;
    expect(article.earlierVersions.map((v: { id: string }) => v.id)).toEqual([preprint.id]);
  });

  it('keeps workspaces apart and gives guests an empty catalog', async () => {
    const north = (await student.get('/api/v1/publications')).json.publications as Row[];
    const harbor = (await harborPi.get('/api/v1/publications')).json;
    expect(harbor.total).toBe(3);
    expect((harbor.publications as Row[]).map((r) => r.id).filter((id) => north.some((r) => r.id === id))).toEqual([]);
    expect((await harborPi.get(`/api/v1/publications/${north[0]!.id}`)).status).toBe(404);

    const guest = await visitor.get('/api/v1/publications');
    expect(guest.status).toBe(200);
    expect(guest.json).toMatchObject({ publications: [], total: 0, coverage: { records: 0, works: 0, worksByYear: [] } });
    expect((await visitor.get(`/api/v1/publications/${north[0]!.id}`)).status).toBe(404);

    expect((await new ApiClient().get('/api/v1/publications')).status).toBe(401);
    expect((await student.get('/api/v1/publications/not-a-uuid')).status).toBe(404);
    expect((await student.request('POST', '/api/v1/publications', { body: { title: 'x' } })).status).toBe(405);
  });
});
