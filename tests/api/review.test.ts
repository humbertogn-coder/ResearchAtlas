import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { northReviewable, seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of the content review workflow. They record reviews as the
 * demo PI and reopen them afterwards, so the demo content ends as it started
 * (the append-only review history keeps the extra entries until `db:reset`).
 */

interface Row {
  id: string;
  slug: string;
  reviewStatus: string;
  reviewedByName: string | null;
  reviewedVersion?: number | null;
}

let pi: ApiClient;
let student: ApiClient;
let owner: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let lessons: Row[];
let northWorkspaceId: string;

const lesson = (slug: string) => {
  const found = lessons.find((l) => l.slug === slug);
  if (!found) throw new Error(`lesson ${slug} not found`);
  return found.id;
};
const review = (client: ApiClient, targetType: string, targetId: string, decision: string, note?: string) =>
  client.post('/api/v1/reviews', { targetType, targetId, decision, ...(note === undefined ? {} : { note }) });
const lessonAsSeenBy = async (client: ApiClient, id: string): Promise<Row> => (await client.get(`/api/v1/lessons/${id}`)).json.lesson;

/** Put every reviewed record of the workspace back to draft. */
async function reopenEverything() {
  const { queue } = (await pi.get('/api/v1/reviews/queue')).json;
  for (const item of [...queue.lessons, ...queue.concepts, ...queue.links]) {
    if (item.reviewStatus === 'reviewed') await review(pi, item.targetType, item.id, 'reopened', 'Test cleanup.');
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
  lessons = (await pi.get('/api/v1/lessons')).json.lessons;
  northWorkspaceId = (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  await reopenEverything();
});

afterAll(async () => {
  await reopenEverything();
});

describe('who may review over HTTP', () => {
  it('requires a session', async () => {
    const anonymous = new ApiClient();
    expect((await anonymous.get('/api/v1/reviews/queue')).status).toBe(401);
    expect((await review(anonymous, 'lesson', lesson('dft-basics'), 'approved')).status).toBe(401);
    expect((await anonymous.get(`/api/v1/reviews?targetType=lesson&targetId=${lesson('dft-basics')}`)).status).toBe(401);
  });

  it('refuses a member and the owner with 403 and leaves the record untouched', async () => {
    for (const client of [student, owner]) {
      const response = await review(client, 'lesson', lesson('dft-basics'), 'approved');
      expect(response.status).toBe(403);
      expect(response.json.error.code).toBe('forbidden');
      expect((await client.get('/api/v1/reviews/queue')).status).toBe(403);
    }
    expect((await lessonAsSeenBy(pi, lesson('dft-basics'))).reviewStatus).toBe('draft');
  });

  it('answers a guest 403 for a shared lesson and 404 for a hidden one', async () => {
    expect((await review(visitor, 'lesson', lesson('python-and-linux-first-steps'), 'approved')).status).toBe(403);
    expect((await review(visitor, 'lesson', lesson('dft-basics'), 'approved')).status).toBe(404);
    expect((await visitor.get('/api/v1/reviews/queue')).status).toBe(403);
  });

  it('answers 404 to the PI of another workspace', async () => {
    const response = await review(harborPi, 'lesson', lesson('dft-basics'), 'approved');
    expect(response.status).toBe(404);
    expect(response.json.error.code).toBe('not_found');
    expect((await harborPi.get(`/api/v1/reviews?targetType=lesson&targetId=${lesson('dft-basics')}`)).status).toBe(404);
  });

  it('refuses a review request without a matching Origin', async () => {
    const body = { targetType: 'lesson', targetId: lesson('dft-basics'), decision: 'approved' };
    expect((await pi.post('/api/v1/reviews', body, { origin: null })).status).toBe(403);
    expect((await pi.post('/api/v1/reviews', body, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await lessonAsSeenBy(pi, lesson('dft-basics'))).reviewStatus).toBe('draft');
  });

  it('validates the request', async () => {
    const id = lesson('dft-basics');
    expect((await review(pi, 'lesson', id, 'rejected')).status).toBe(400);
    expect((await review(pi, 'project', id, 'approved')).status).toBe(400);
    expect((await review(pi, 'lesson', 'not-a-uuid', 'approved')).status).toBe(400);
    expect((await review(pi, 'lesson', id, 'approved', 'x'.repeat(2001))).status).toBe(400);
    expect((await pi.get('/api/v1/reviews?targetType=lesson')).status).toBe(400);
  });
});

describe('reviewing as the PI', () => {
  it('lists the queue with counts for the active workspace only', async () => {
    const response = await pi.get('/api/v1/reviews/queue');
    expect(response.status).toBe(200);
    const { summary, queue } = response.json;
    expect(summary).toEqual({
      lessons: { reviewed: 0, total: seed.north.lessons },
      concepts: { reviewed: 0, total: seed.north.concepts },
      links: { reviewed: 0, total: seed.north.links },
      citations: { confirmed: 0, problems: 0, total: seed.north.citations },
      awaiting: northReviewable,
    });
    expect(queue.lessons.map((l: { title: string }) => l.title)).not.toContain('Molecular dynamics: the time step');
    expect(queue.links.every((l: { title: string }) => / (requires|uses|is related to) /.test(l.title))).toBe(true);
  });

  it('records a lesson review, shows it to readers and keeps a history', async () => {
    const id = lesson('python-and-linux-first-steps');
    const approved = await review(pi, 'lesson', id, 'approved', '  Commands checked on a test account.  ');
    expect(approved.status).toBe(200);
    expect(approved.json.review).toMatchObject({ targetType: 'lesson', targetId: id, decision: 'approved', resultingStatus: 'reviewed' });

    // A member sees who reviewed which version.
    expect(await lessonAsSeenBy(student, id)).toMatchObject({
      reviewStatus: 'reviewed',
      reviewedByName: 'Dr. Alex Rivera (demo PI)',
      reviewedVersion: 1,
    });
    // A guest sees that it is reviewed, but no member name and no history.
    expect(await lessonAsSeenBy(visitor, id)).toMatchObject({ reviewStatus: 'reviewed', reviewedByName: null });
    expect((await visitor.get(`/api/v1/reviews?targetType=lesson&targetId=${id}`)).json.history).toEqual([]);

    const history = (await student.get(`/api/v1/reviews?targetType=lesson&targetId=${id}`)).json.history;
    expect(history[0]).toMatchObject({
      decision: 'approved',
      resultingStatus: 'reviewed',
      lessonVersion: 1,
      note: 'Commands checked on a test account.',
      reviewerName: 'Dr. Alex Rivera (demo PI)',
      selfReview: true,
    });

    // Approving again conflicts; reopening returns it to draft and clears the reviewer.
    const again = await review(pi, 'lesson', id, 'approved');
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe('conflict');

    const reopened = await review(pi, 'lesson', id, 'reopened', 'Reopened by the test.');
    expect(reopened.json.review.resultingStatus).toBe('draft');
    expect(await lessonAsSeenBy(student, id)).toMatchObject({ reviewStatus: 'draft', reviewedByName: null, reviewedVersion: null });
    expect((await review(pi, 'lesson', id, 'reopened')).status).toBe(409);
  });

  it('records reviews of a concept and of a link, visible in the graph', async () => {
    const graph = (await pi.get('/api/v1/graph/neighborhood')).json;
    const concept = graph.nodes.find((n: { slug: string }) => n.slug === 'arrhenius-rate');
    const edge = graph.edges[0];

    expect((await review(pi, 'entity', concept.id, 'approved')).status).toBe(200);
    expect((await review(pi, 'relationship', edge.id, 'approved')).status).toBe(200);

    const after = (await student.get('/api/v1/graph/neighborhood')).json;
    expect(after.nodes.find((n: { id: string }) => n.id === concept.id)).toMatchObject({
      reviewStatus: 'reviewed',
      reviewedByName: 'Dr. Alex Rivera (demo PI)',
    });
    expect(after.nodes.find((n: { id: string }) => n.id === concept.id).reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(after.edges.find((e: { id: string }) => e.id === edge.id).reviewStatus).toBe('reviewed');
    expect((await pi.get('/api/v1/reviews/queue')).json.summary).toMatchObject({
      concepts: { reviewed: 1, total: seed.north.concepts },
      links: { reviewed: 1, total: seed.north.links },
      awaiting: northReviewable - 2,
    });

    await review(pi, 'entity', concept.id, 'reopened');
    await review(pi, 'relationship', edge.id, 'reopened');
    expect((await pi.get('/api/v1/reviews/queue')).json.summary.awaiting).toBe(northReviewable);
  });
});
