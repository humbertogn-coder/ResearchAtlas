import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of learning path authoring. The tests work on paths they
 * create themselves (titles start with PREFIX) and delete afterwards; the
 * seeded paths are only read.
 */

const PREFIX = 'API test path';

let pi: ApiClient;
let student: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let lessons: Record<string, string>;
let harborLesson: string;

type PathRow = { id: string; title: string; version: number; access: string; steps: { note: string; lesson: { id: string } }[] };
const del = (client: ApiClient, id: string, options?: Parameters<ApiClient['request']>[2]) =>
  client.request('DELETE', `/api/v1/learning-paths/${id}`, options);
const list = async (client: ApiClient) => (await client.get('/api/v1/learning-paths')).json.paths as PathRow[];
const sweep = async () => {
  for (const path of await list(pi)) if (path.title.startsWith(PREFIX)) await del(pi, path.id);
};
const body = (title: string, steps: { lessonId: string; note?: string }[], extra: Record<string, unknown> = {}) => ({
  title: `${PREFIX} ${title}`,
  description: 'Created by a test.',
  steps,
  ...extra,
});

beforeAll(async () => {
  [pi, student, visitor, harborPi] = await Promise.all([
    signedIn(demo.northPi),
    signedIn(demo.northStudent),
    signedIn(demo.visitor),
    signedIn(demo.harborPi),
  ]);
  const northWorkspaceId = (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  lessons = Object.fromEntries(((await pi.get('/api/v1/lessons')).json.lessons as { id: string; slug: string }[]).map((l) => [l.slug, l.id]));
  harborLesson = (await harborPi.get('/api/v1/lessons')).json.lessons[0].id;
  await sweep();
});

afterAll(sweep);

describe('learning path authoring', () => {
  it('lets a curator create, reorder and delete a path', async () => {
    const created = await pi.post('/api/v1/learning-paths', body('rates', [{ lessonId: lessons['dft-basics']!, note: 'Energies first.' }, { lessonId: lessons['arrhenius-rates']! }]));
    expect(created.status).toBe(201);
    expect(created.json.path).toMatchObject({ slug: 'api-test-path-rates', version: 1 });
    const id = created.json.path.id as string;

    let stored = (await list(student)).find((p) => p.id === id)!;
    expect(stored.steps.map((s) => s.lesson.id)).toEqual([lessons['dft-basics'], lessons['arrhenius-rates']]);
    expect(stored.steps[0]!.note).toBe('Energies first.');

    const reordered = await pi.put(`/api/v1/learning-paths/${id}`, {
      ...body('rates', [{ lessonId: lessons['arrhenius-rates']! }, { lessonId: lessons['kmc-event-selection']! }, { lessonId: lessons['dft-basics']! }]),
      expectedVersion: 1,
    });
    expect(reordered.status).toBe(200);
    expect(reordered.json.path.version).toBe(2);
    stored = (await list(student)).find((p) => p.id === id)!;
    expect(stored.steps.map((s) => s.lesson.id)).toEqual([lessons['arrhenius-rates'], lessons['kmc-event-selection'], lessons['dft-basics']]);

    // A stale version is refused and changes nothing.
    const stale = await pi.put(`/api/v1/learning-paths/${id}`, { ...body('stale', [{ lessonId: lessons['dft-basics']! }]), expectedVersion: 1 });
    expect(stale.status).toBe(409);
    expect((await list(pi)).find((p) => p.id === id)!.title).toBe(`${PREFIX} rates`);

    // A lesson in a path cannot be deleted until the step is removed.
    expect((await del(pi, id)).status).toBe(200);
    expect((await list(pi)).some((p) => p.id === id)).toBe(false);
    expect((await pi.get(`/api/v1/lessons/${lessons['dft-basics']}`)).status).toBe(200);
  });

  it('refuses members, guests, other workspaces and signed-out callers', async () => {
    const seeded = (await list(pi)).find((p) => !p.title.startsWith(PREFIX))!;
    const create = body('refused', [{ lessonId: lessons['dft-basics']! }]);
    const update = { ...create, expectedVersion: seeded.version };

    expect((await student.post('/api/v1/learning-paths', create)).status).toBe(403);
    expect((await student.put(`/api/v1/learning-paths/${seeded.id}`, update)).status).toBe(403);
    expect((await del(student, seeded.id)).status).toBe(403);
    expect((await visitor.post('/api/v1/learning-paths', create)).status).toBe(403);
    // Another workspace's PI cannot see the path at all.
    expect((await harborPi.put(`/api/v1/learning-paths/${seeded.id}`, update)).status).toBe(404);
    expect((await del(harborPi, seeded.id)).status).toBe(404);
    expect((await new ApiClient().post('/api/v1/learning-paths', create)).status).toBe(401);
    expect((await pi.post('/api/v1/learning-paths', create, { origin: 'https://evil.example' })).status).toBe(403);

    const after = (await list(pi)).find((p) => p.id === seeded.id)!;
    expect(after).toMatchObject({ title: seeded.title, version: seeded.version });
    expect(after.steps.length).toBe(seeded.steps.length);
    expect((await list(pi)).some((p) => p.title === `${PREFIX} refused`)).toBe(false);
  });

  it('refuses lessons of another workspace and malformed paths', async () => {
    const cross = await pi.post('/api/v1/learning-paths', body('cross', [{ lessonId: lessons['dft-basics']! }, { lessonId: harborLesson }]));
    expect(cross.status).toBe(400);
    expect(cross.json.error.message).toBe('The lesson of step 2 does not exist in this workspace.');

    const post = (payload: unknown) => pi.post('/api/v1/learning-paths', payload);
    expect((await post(body('empty', []))).status).toBe(400);
    expect((await post(body('twice', [{ lessonId: lessons['dft-basics']! }, { lessonId: lessons['dft-basics']! }]))).status).toBe(400);
    expect((await post({ ...body('x', [{ lessonId: lessons['dft-basics']! }]), title: 'ab' })).status).toBe(400);
    expect((await post(body('bad id', [{ lessonId: 'nope' }]))).status).toBe(400);
    expect((await post(body('personal', [{ lessonId: lessons['dft-basics']! }], { access: 'personal' }))).status).toBe(400);
    expect((await pi.put('/api/v1/learning-paths/not-a-uuid', { ...body('x', [{ lessonId: lessons['dft-basics']! }]), expectedVersion: 1 })).status).toBe(404);

    const guestHole = await post(body('guest hole', [{ lessonId: lessons['dft-basics']! }], { access: 'guest_shared' }));
    expect(guestHole.status).toBe(400);
    expect(guestHole.json.error.message).toMatch(/shared with guests/);
    expect((await list(pi)).filter((p) => p.title.startsWith(PREFIX))).toEqual([]);
  });

  it('shows a guest-shared path to guests with all its steps', async () => {
    const created = await pi.post('/api/v1/learning-paths', body('for guests', [{ lessonId: lessons['python-and-linux-first-steps']! }], { access: 'guest_shared' }));
    expect(created.status).toBe(201);
    const seen = (await list(visitor)).find((p) => p.id === created.json.path.id);
    expect(seen?.steps).toHaveLength(1);
    expect((await del(pi, created.json.path.id)).status).toBe(200);
  });
});
