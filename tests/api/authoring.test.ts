import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { northReviewable, seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of concept and link authoring. Everything is done on
 * concepts the tests create themselves (titles start with PREFIX) and delete
 * afterwards, so the seeded content is never edited.
 */

const PREFIX = 'API test concept';

let pi: ApiClient;
let student: ApiClient;
let owner: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let dftId: string;

const concept = (title: string, extra: Record<string, unknown> = {}) => ({ type: 'method', title, summary: 'Created by a test.', tags: ['testing'], ...extra });
const del = (client: ApiClient, path: string, options?: Parameters<ApiClient['request']>[2]) => client.request('DELETE', path, options);

/** Delete every concept left behind by this file, reopening reviews first. */
async function sweep() {
  const graph = (await pi.get('/api/v1/graph/neighborhood')).json;
  for (const node of graph.nodes as { id: string; title: string; reviewStatus: string }[]) {
    if (!node.title.startsWith(PREFIX)) continue;
    if (node.reviewStatus === 'reviewed') await pi.post('/api/v1/reviews', { targetType: 'entity', targetId: node.id, decision: 'reopened' });
    await del(pi, `/api/v1/concepts/${node.id}`);
  }
}

beforeAll(async () => {
  [pi, student, owner, visitor, harborPi] = await Promise.all([
    signedIn(demo.northPi),
    signedIn(demo.northStudent),
    signedIn(demo.northOwner),
    signedIn(demo.visitor),
    signedIn(demo.harborPi),
  ]);
  const northWorkspaceId = (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  await sweep();
  const graph = (await pi.get('/api/v1/graph/neighborhood')).json;
  dftId = graph.nodes.find((n: { slug: string }) => n.slug === 'density-functional-theory').id;
});

afterAll(async () => {
  await sweep();
});

describe('who may author over HTTP', () => {
  it('requires a session', async () => {
    const anonymous = new ApiClient();
    expect((await anonymous.post('/api/v1/concepts', concept(`${PREFIX} anonymous`))).status).toBe(401);
    expect((await anonymous.put(`/api/v1/concepts/${dftId}`, { ...concept('x'), expectedVersion: 1 })).status).toBe(401);
    expect((await del(anonymous, `/api/v1/concepts/${dftId}`)).status).toBe(401);
    expect((await anonymous.post('/api/v1/links', {})).status).toBe(401);
    expect((await anonymous.get(`/api/v1/concepts/${dftId}`)).status).toBe(401);
  });

  it('refuses members, the owner and guests with 403, and other workspaces with 404', async () => {
    for (const client of [student, owner, visitor]) {
      const response = await client.post('/api/v1/concepts', concept(`${PREFIX} refused`));
      expect(response.status).toBe(403);
      expect(response.json.error.code).toBe('forbidden');
    }
    for (const client of [student, owner]) {
      expect((await client.put(`/api/v1/concepts/${dftId}`, { ...concept('Changed'), expectedVersion: 1 })).status).toBe(403);
      expect((await del(client, `/api/v1/concepts/${dftId}`)).status).toBe(403);
    }
    // Hidden from the guest and from the other workspace: indistinguishable from missing.
    for (const client of [visitor, harborPi]) {
      expect((await client.get(`/api/v1/concepts/${dftId}`)).status).toBe(404);
      expect((await client.put(`/api/v1/concepts/${dftId}`, { ...concept('Changed'), expectedVersion: 1 })).status).toBe(404);
      expect((await del(client, `/api/v1/concepts/${dftId}`)).status).toBe(404);
    }
    const stillThere = (await pi.get(`/api/v1/concepts/${dftId}`)).json.concept;
    expect(stillThere).toMatchObject({ title: 'Density functional theory (DFT)', version: 1 });
  });

  it('refuses state-changing requests without a matching Origin', async () => {
    expect((await pi.post('/api/v1/concepts', concept(`${PREFIX} csrf`), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await del(pi, `/api/v1/concepts/${dftId}`, { origin: null })).status).toBe(403);
    expect((await del(pi, `/api/v1/links/${dftId}`, { origin: 'https://evil.example' })).status).toBe(403);
  });

  it('validates the request', async () => {
    expect((await pi.post('/api/v1/concepts', concept(`${PREFIX} x`, { type: 'publication' }))).status).toBe(400);
    expect((await pi.post('/api/v1/concepts', concept('   '))).status).toBe(400);
    expect((await pi.post('/api/v1/concepts', concept(`${PREFIX} x`, { tags: ['Not A Tag'] }))).status).toBe(400);
    expect((await pi.post('/api/v1/concepts', concept(`${PREFIX} x`, { access: 'personal' }))).status).toBe(400);
    expect((await pi.put(`/api/v1/concepts/${dftId}`, concept('No version'))).status).toBe(400);
    expect((await pi.post('/api/v1/links', { sourceId: dftId, targetId: dftId, type: 'uses', rationale: 'Self.' })).status).toBe(400);
    expect((await pi.post('/api/v1/links', { sourceId: dftId, targetId: dftId.replace(/.$/, '0'), type: 'uses', rationale: ' ' })).status).toBe(400);
    expect((await pi.get('/api/v1/concepts/not-a-uuid')).status).toBe(404);
  });
});

describe('authoring as the PI', () => {
  it('creates, edits, links, reviews and deletes a concept, with a history at every step', async () => {
    const created = await pi.post('/api/v1/concepts', concept(`${PREFIX} umbrella sampling`));
    expect(created.status).toBe(201);
    expect(created.json.concept).toMatchObject({ slug: 'api-test-concept-umbrella-sampling', version: 1 });
    const id: string = created.json.concept.id;

    // Readers of the workspace see the draft at once; guests do not.
    expect((await student.get(`/api/v1/concepts/${id}`)).json.concept).toMatchObject({
      title: `${PREFIX} umbrella sampling`,
      type: 'method',
      tags: ['testing'],
      access: 'workspace',
      reviewStatus: 'draft',
      isDemo: true,
      links: [],
    });
    expect((await visitor.get(`/api/v1/concepts/${id}`)).status).toBe(404);
    expect((await pi.get('/api/v1/reviews/queue')).json.summary).toMatchObject({
      concepts: { reviewed: 0, total: seed.north.concepts + 1 },
      awaiting: northReviewable + 1,
    });

    // Edit: a new version; a second save from the old page is refused.
    const edit = { ...concept(`${PREFIX} umbrella sampling (edited)`), expectedVersion: 1, changeNote: 'Clarified the title.' };
    const edited = await pi.put(`/api/v1/concepts/${id}`, edit);
    expect(edited.json.concept).toMatchObject({ version: 2, reviewStatus: 'draft' });
    const stale = await pi.put(`/api/v1/concepts/${id}`, { ...edit, title: `${PREFIX} stale` });
    expect(stale.status).toBe(409);
    expect(stale.json.error.message).toContain('changed by someone else');
    const versions = (await student.get(`/api/v1/concepts/${id}`)).json.concept.versions;
    expect(versions.map((v: { version: number; changeNote: string; editedByName: string }) => [v.version, v.changeNote, v.editedByName])).toEqual([
      [2, 'Clarified the title.', 'Dr. Alex Rivera (demo PI)'],
      [1, '', 'Dr. Alex Rivera (demo PI)'],
    ]);

    // Links: created as drafts with a reason; duplicates and prerequisite loops are refused.
    const link = await pi.post('/api/v1/links', { sourceId: id, targetId: dftId, type: 'requires', rationale: 'Needs energies from DFT.' });
    expect(link.status).toBe(201);
    expect((await pi.post('/api/v1/links', { sourceId: id, targetId: dftId, type: 'requires', rationale: 'Again.' })).status).toBe(409);
    const loop = await pi.post('/api/v1/links', { sourceId: dftId, targetId: id, type: 'requires', rationale: 'Loop.' });
    expect(loop.status).toBe(400);
    expect(loop.json.error.message).toBe('This link would close a prerequisite loop.');
    const linked = (await student.get(`/api/v1/concepts/${id}`)).json.concept.links;
    expect(linked).toEqual([
      { id: link.json.link.id, type: 'requires', direction: 'out', other: { id: dftId, title: 'Density functional theory (DFT)' }, rationale: 'Needs energies from DFT.', reviewStatus: 'draft' },
    ]);
    const neighborhood = (await student.get(`/api/v1/graph/neighborhood?focus=${id}&depth=1`)).json;
    expect(neighborhood.nodes.map((n: { id: string }) => n.id).sort()).toEqual([id, dftId].sort());

    // A reviewed concept returns to draft when it is edited, and cannot be deleted while reviewed.
    expect((await pi.post('/api/v1/reviews', { targetType: 'entity', targetId: id, decision: 'approved' })).status).toBe(200);
    const blocked = await del(pi, `/api/v1/concepts/${id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error.message).toBe('Reopen the review before deleting a reviewed concept.');
    const afterReview = await pi.put(`/api/v1/concepts/${id}`, { ...edit, expectedVersion: 2, summary: 'Edited after the review.', changeNote: '' });
    expect(afterReview.json.concept).toMatchObject({ version: 3, reviewStatus: 'draft' });

    // Remove the link, then the concept.
    expect((await del(student, `/api/v1/links/${link.json.link.id}`)).status).toBe(403);
    expect((await del(pi, `/api/v1/links/${link.json.link.id}`)).status).toBe(200);
    expect((await del(pi, `/api/v1/links/${link.json.link.id}`)).status).toBe(404);
    expect((await del(pi, `/api/v1/concepts/${id}`)).status).toBe(200);
    expect((await pi.get(`/api/v1/concepts/${id}`)).status).toBe(404);
    expect((await pi.get('/api/v1/reviews/queue')).json.summary.concepts.total).toBe(seed.north.concepts);
  });

  it('refuses to delete a concept that a lesson teaches', async () => {
    const response = await del(pi, `/api/v1/concepts/${dftId}`);
    expect(response.status).toBe(409);
    expect(response.json.error.message).toBe('A lesson teaches this concept.');
  });

  it('lets a concept be shared with guests, effective at once', async () => {
    const created = await pi.post('/api/v1/concepts', concept(`${PREFIX} shared`, { access: 'guest_shared' }));
    const id: string = created.json.concept.id;
    expect((await visitor.get(`/api/v1/concepts/${id}`)).json.concept).toMatchObject({ access: 'guest_shared', versions: [] });
    await pi.put(`/api/v1/concepts/${id}`, { ...concept(`${PREFIX} shared`), access: 'workspace', expectedVersion: 1 });
    expect((await visitor.get(`/api/v1/concepts/${id}`)).status).toBe(404);
    expect((await del(pi, `/api/v1/concepts/${id}`)).status).toBe(200);
  });
});
