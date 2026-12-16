import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of the member list and of designating reviewers and
 * curators. The only membership these tests change is the demo student's, and
 * they put it back.
 */

const PREFIX = 'API test member rights';

let pi: ApiClient;
let owner: ApiClient;
let student: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let ids: Record<'pi' | 'owner' | 'student' | 'visitor', string>;
let harborIds: Record<'pi' | 'student', string>;

type MemberRow = { userId: string; displayName: string; role: string; canReview: boolean; canCurate: boolean };
const rights = (client: ApiClient, userId: string, body: unknown, options?: Parameters<ApiClient['request']>[2]) =>
  client.put(`/api/v1/members/${userId}/rights`, body, options);
const reset = () => rights(pi, ids.student, { canReview: false, canCurate: false });
const role = async (client: ApiClient) => (await client.get('/api/v1/workspaces')).json.workspaces.find((w: { slug: string }) => w.slug === 'northfield-materials');

beforeAll(async () => {
  [pi, owner, student, visitor, harborPi] = await Promise.all([
    signedIn(demo.northPi),
    signedIn(demo.northOwner),
    signedIn(demo.northStudent),
    signedIn(demo.visitor),
    signedIn(demo.harborPi),
  ]);
  const northWorkspaceId = (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  const me = async (client: ApiClient) => (await client.get('/api/v1/me')).json.user.id as string;
  ids = { pi: await me(pi), owner: await me(owner), student: await me(student), visitor: await me(visitor) };
  harborIds = { pi: await me(harborPi), student: await me(await signedIn(demo.harborStudent)) };
  await reset();
});

afterAll(async () => {
  const graph = (await pi.get('/api/v1/graph/neighborhood')).json;
  for (const node of graph.nodes as { id: string; title: string }[]) {
    if (node.title.startsWith(PREFIX)) await pi.request('DELETE', `/api/v1/concepts/${node.id}`);
  }
  await reset();
});

describe('member list', () => {
  it('shows full members the people of their own workspace only', async () => {
    const response = await student.get('/api/v1/members');
    expect(response.status).toBe(200);
    const members = response.json.members as MemberRow[];
    // A local database may also hold local accounts added with `npm run user:add`
    // (ADR 0017); the demo members must be exactly the seeded ones.
    const northDemo = new Set(Object.values(ids));
    const seeded = members.filter((m) => northDemo.has(m.userId));
    expect(seeded.map((m) => m.role)).toEqual(['pi', 'owner', 'member', 'guest']);
    expect(seeded.map((m) => m.userId).sort()).toEqual([...northDemo].sort());
    expect(JSON.stringify(response.json)).not.toMatch(/@|password/i);

    const harbor = (await harborPi.get('/api/v1/members')).json.members as MemberRow[];
    const harborOnly = [harborIds.pi, harborIds.student];
    expect(harbor.map((m) => m.userId)).toEqual(expect.arrayContaining([...harborOnly, ids.visitor]));
    expect(harbor.map((m) => m.userId)).not.toContain(ids.student);
    for (const id of harborOnly) expect(members.map((m) => m.userId)).not.toContain(id);
  });

  it('is closed to guests and to signed-out callers', async () => {
    expect((await visitor.get('/api/v1/members')).status).toBe(403);
    expect((await new ApiClient().get('/api/v1/members')).status).toBe(401);
  });
});

describe('designating reviewers and curators', () => {
  it('lets the PI give and take back rights, with immediate effect', async () => {
    const concept = { type: 'method', title: `${PREFIX} concept`, summary: 'Created by a test.', tags: ['testing'] };
    expect((await student.post('/api/v1/concepts', concept)).status).toBe(403);

    const granted = await rights(pi, ids.student, { canReview: false, canCurate: true });
    expect(granted.status).toBe(200);
    expect(granted.json).toEqual({ member: { userId: ids.student, canReview: false, canCurate: true }, changed: true });
    expect(await role(student)).toMatchObject({ canReview: false, canCurate: true });

    const created = await student.post('/api/v1/concepts', concept);
    expect(created.status).toBe(201);
    expect((await student.request('DELETE', `/api/v1/concepts/${created.json.concept.id}`)).status).toBe(200);

    // Asking for what is already the case changes nothing.
    expect((await rights(pi, ids.student, { canReview: false, canCurate: true })).json.changed).toBe(false);

    expect((await reset()).json.changed).toBe(true);
    expect((await student.post('/api/v1/concepts', concept)).status).toBe(403);
    expect(await role(student)).toMatchObject({ canReview: false, canCurate: false });
  });

  it('lets the owner designate', async () => {
    expect((await rights(owner, ids.student, { canReview: true, canCurate: false })).status).toBe(200);
    const listed = ((await pi.get('/api/v1/members')).json.members as MemberRow[]).find((m) => m.userId === ids.student);
    expect(listed).toMatchObject({ canReview: true, canCurate: false });
    await reset();
  });

  it('refuses members, guests, other workspaces and signed-out callers', async () => {
    const body = { canReview: true, canCurate: true };
    expect((await rights(student, ids.student, body)).status).toBe(403);
    expect((await rights(student, ids.owner, body)).status).toBe(403);
    // To a guest and to another workspace's PI the member does not exist.
    expect((await rights(visitor, ids.student, body)).status).toBe(404);
    expect((await rights(harborPi, ids.student, body)).status).toBe(404);
    expect((await rights(new ApiClient(), ids.student, body)).status).toBe(401);
    expect((await rights(pi, ids.student, body, { origin: 'https://evil.example' })).status).toBe(403);
    const listed = ((await pi.get('/api/v1/members')).json.members as MemberRow[]).find((m) => m.userId === ids.student);
    expect(listed).toMatchObject({ canReview: false, canCurate: false });
  });

  it('refuses guests and the PI as targets, and malformed requests', async () => {
    const guest = await rights(pi, ids.visitor, { canReview: true, canCurate: false });
    expect(guest.status).toBe(400);
    expect(guest.json.error.message).toBe('A guest cannot review or curate content.');
    const self = await rights(pi, ids.pi, { canReview: false, canCurate: false });
    expect(self.status).toBe(400);
    expect(self.json.error.message).toBe('The principal investigator reviews and curates by role.');

    expect((await rights(pi, ids.student, { canReview: true })).status).toBe(400);
    expect((await rights(pi, ids.student, { canReview: 'yes', canCurate: false })).status).toBe(400);
    expect((await rights(pi, 'not-a-uuid', { canReview: true, canCurate: true })).status).toBe(404);
    expect((await rights(pi, '00000000-0000-4000-8000-000000000000', { canReview: true, canCurate: true })).status).toBe(404);
  });
});
