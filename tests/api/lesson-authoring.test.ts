import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of lesson authoring. They work only on lessons they create
 * (titles start with PREFIX) and delete afterwards; seeded lessons are never
 * edited.
 */

const PREFIX = 'API test lesson';

let pi: ApiClient;
let student: ApiClient;
let owner: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let conceptId: string;
let dftLessonId: string;

const body = (change: Record<string, unknown> = {}) => ({
  objectives: ['Explain the test.'],
  assumptions: ['Synthetic content written by a test.'],
  concept: 'Concept text.',
  theory: 'Theory text.',
  code: 'Code text.',
  example: 'Example text.',
  references: [{ id: 'test-2026', citation: 'A placeholder citation written by a test (2026).', doi: null, url: null }],
  ...change,
});
const lesson = (title: string, change: Record<string, unknown> = {}) => ({
  conceptId,
  title,
  summary: 'Created by a test.',
  level: 'introductory',
  estimatedMinutes: 10,
  license: 'Test content, not for reuse.',
  body: body(),
  ...change,
});
const del = (client: ApiClient, path: string) => client.request('DELETE', path);
const detail = async (client: ApiClient, id: string) => (await client.get(`/api/v1/lessons/${id}`)).json.lesson;

async function sweep() {
  for (const row of (await pi.get('/api/v1/lessons')).json.lessons as { id: string; title: string; reviewStatus: string }[]) {
    if (!row.title.startsWith(PREFIX)) continue;
    if (row.reviewStatus === 'reviewed') await pi.post('/api/v1/reviews', { targetType: 'lesson', targetId: row.id, decision: 'reopened' });
    await del(pi, `/api/v1/lessons/${row.id}`);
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
  await visitor.post('/api/v1/workspaces/select', { workspaceId: (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId });
  await sweep();
  const graph = (await pi.get('/api/v1/graph/neighborhood')).json;
  conceptId = graph.nodes.find((n: { slug: string }) => n.slug === 'free-energy-sampling').id;
  dftLessonId = (await pi.get('/api/v1/lessons')).json.lessons.find((l: { slug: string }) => l.slug === 'dft-basics').id;
});

afterAll(async () => {
  await sweep();
});

describe('who may write lessons over HTTP', () => {
  it('requires a session, a curator and a readable concept', async () => {
    const anonymous = new ApiClient();
    expect((await anonymous.post('/api/v1/lessons', lesson(`${PREFIX} anonymous`))).status).toBe(401);
    expect((await anonymous.put(`/api/v1/lessons/${dftLessonId}`, {})).status).toBe(401);
    expect((await del(anonymous, `/api/v1/lessons/${dftLessonId}`)).status).toBe(401);
    for (const client of [student, owner]) {
      expect((await client.post('/api/v1/lessons', lesson(`${PREFIX} refused`))).status).toBe(403);
      expect((await client.put(`/api/v1/lessons/${dftLessonId}`, { ...lesson('Changed'), expectedVersion: 1 })).status).toBe(403);
      expect((await del(client, `/api/v1/lessons/${dftLessonId}`)).status).toBe(403);
    }
    // The concept and the lesson are hidden from the guest and from the other workspace.
    for (const client of [visitor, harborPi]) {
      expect((await client.post('/api/v1/lessons', lesson(`${PREFIX} refused`))).status).toBe(404);
      expect((await client.put(`/api/v1/lessons/${dftLessonId}`, { ...lesson('Changed'), expectedVersion: 1 })).status).toBe(404);
      expect((await del(client, `/api/v1/lessons/${dftLessonId}`)).status).toBe(404);
      expect((await client.get(`/api/v1/lessons/${dftLessonId}/versions`)).status).toBe(404);
    }
    expect((await pi.post('/api/v1/lessons', lesson(`${PREFIX} csrf`), { origin: 'https://evil.example' })).status).toBe(403);
    expect(await detail(pi, dftLessonId)).toMatchObject({ title: 'DFT basics', version: 1 });
  });

  it('validates the lesson in the API and again in the database', async () => {
    const post = (change: Record<string, unknown>) => pi.post('/api/v1/lessons', lesson(`${PREFIX} invalid`, change));
    expect((await post({ license: ' ' })).status).toBe(400);
    expect((await post({ level: 'expert' })).status).toBe(400);
    expect((await post({ widgetKey: 'unknown-widget' })).status).toBe(400);
    expect((await post({ estimatedMinutes: 0 })).status).toBe(400);
    expect((await post({ body: body({ theory: '  ' }) })).status).toBe(400);
    expect((await post({ body: body({ objectives: [] }) })).status).toBe(400);
    const twice = body().references[0];
    expect((await post({ body: body({ references: [twice, twice] }) })).status).toBe(400);
    expect((await post({ body: body({ references: [{ ...twice, url: 'http://insecure.example' }] }) })).status).toBe(400);
    // A rule only the database knows: the concept is not shared with guests.
    const shared = await post({ access: 'guest_shared' });
    expect(shared.status).toBe(400);
    expect(shared.json.error.message).toBe('Share the concept with guests before sharing its lesson with guests.');
    expect((await pi.get('/api/v1/lessons')).json.lessons).toHaveLength(seed.north.lessons);
  });
});

describe('writing a lesson as the PI', () => {
  it('creates a lesson, publishes a second version that resets review and citation checks, and deletes it', async () => {
    const created = await pi.post('/api/v1/lessons', lesson(`${PREFIX} umbrella sampling`, { body: body({ references: [{ id: 'test-2026', citation: 'A placeholder citation written by a test (2026).', doi: null, url: null, verification: 'verified' }] }) }));
    expect(created.status).toBe(201);
    expect(created.json.lesson).toMatchObject({ slug: 'api-test-lesson-umbrella-sampling', version: 1 });
    const id: string = created.json.lesson.id;

    const first = await detail(student, id);
    expect(first).toMatchObject({ reviewStatus: 'draft', version: 1, isDemo: true, referenceChecks: {}, contentLicense: 'Test content, not for reuse.' });
    expect(first.body.references).toEqual([{ id: 'test-2026', citation: 'A placeholder citation written by a test (2026).', doi: null, url: null }]);
    expect((await visitor.get(`/api/v1/lessons/${id}`)).status).toBe(404);

    // A learner completes it; a reviewer confirms the citation and reviews version 1.
    await student.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' });
    expect((await pi.post(`/api/v1/lessons/${id}/reference-checks`, { referenceId: 'test-2026', outcome: 'confirmed' })).status).toBe(200);
    expect((await pi.post('/api/v1/reviews', { targetType: 'lesson', targetId: id, decision: 'approved' })).status).toBe(200);
    expect(await detail(student, id)).toMatchObject({ reviewStatus: 'reviewed', reviewedVersion: 1 });

    // Version 2: draft again, citations unchecked again, the learner's progress kept with its version.
    const edit = { ...lesson(`${PREFIX} umbrella sampling`), body: body({ theory: 'Theory text, extended.' }), expectedVersion: 1, changeNote: 'Extended the theory.' };
    const published = await pi.put(`/api/v1/lessons/${id}`, edit);
    expect(published.json.lesson).toMatchObject({ version: 2, reviewStatus: 'draft', slug: 'api-test-lesson-umbrella-sampling' });
    const second = await detail(student, id);
    expect(second).toMatchObject({ version: 2, reviewStatus: 'draft', reviewedByName: null, reviewedVersion: null, referenceChecks: {}, progress: 'completed' });
    expect(second.body.theory).toBe('Theory text, extended.');
    expect(second.progressDetail.lessonVersion).toBe(1);

    const stale = await pi.put(`/api/v1/lessons/${id}`, { ...edit, title: `${PREFIX} stale` });
    expect(stale.status).toBe(409);
    expect(stale.json.error.message).toContain('changed by someone else');
    const unchanged = await pi.put(`/api/v1/lessons/${id}`, { ...edit, expectedVersion: 2, changeNote: '' });
    expect(unchanged.json.lesson.version).toBe(2);

    const versions = (await student.get(`/api/v1/lessons/${id}/versions`)).json.versions;
    expect(versions.map((v: { version: number; changeNote: string; publishedByName: string }) => [v.version, v.changeNote, v.publishedByName])).toEqual([
      [2, 'Extended the theory.', 'Dr. Alex Rivera (demo PI)'],
      [1, '', 'Dr. Alex Rivera (demo PI)'],
    ]);
    // The check of version 1 is still in the history.
    const checks = (await student.get(`/api/v1/lessons/${id}/reference-checks`)).json.history;
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({ lessonVersion: 1, outcome: 'confirmed' });

    // A reviewed lesson cannot be deleted; a draft can.
    await pi.post('/api/v1/reviews', { targetType: 'lesson', targetId: id, decision: 'approved' });
    const blocked = await del(pi, `/api/v1/lessons/${id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error.message).toBe('Reopen the review before deleting a reviewed lesson.');
    await pi.post('/api/v1/reviews', { targetType: 'lesson', targetId: id, decision: 'reopened' });
    expect((await del(pi, `/api/v1/lessons/${id}`)).status).toBe(200);
    expect((await pi.get(`/api/v1/lessons/${id}`)).status).toBe(404);
    expect((await pi.get('/api/v1/lessons')).json.lessons).toHaveLength(seed.north.lessons);
  });

  it('refuses to delete a lesson that is a step of a learning path', async () => {
    const response = await del(pi, `/api/v1/lessons/${dftLessonId}`);
    expect(response.status).toBe(409);
    expect(response.json.error.message).toBe('The lesson is a step of a learning path.');
  });
});
