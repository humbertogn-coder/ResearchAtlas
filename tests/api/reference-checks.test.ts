import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demo } from '../support/env';
import { seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of citation checks. They record checks as the demo PI and
 * clear them afterwards (the append-only history keeps the entries until
 * `db:reset`).
 */

interface LessonRow {
  id: string;
  slug: string;
}

let pi: ApiClient;
let student: ApiClient;
let owner: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let lessons: LessonRow[];

const lesson = (slug: string) => {
  const found = lessons.find((l) => l.slug === slug);
  if (!found) throw new Error(`lesson ${slug} not found`);
  return found.id;
};
const check = (client: ApiClient, lessonId: string, referenceId: string, outcome: string, note?: string) =>
  client.post(`/api/v1/lessons/${lessonId}/reference-checks`, { referenceId, outcome, ...(note === undefined ? {} : { note }) });
const checksSeenBy = async (client: ApiClient, lessonId: string) => (await client.get(`/api/v1/lessons/${lessonId}`)).json.lesson.referenceChecks;

async function clearEverything() {
  for (const { id } of lessons) {
    for (const referenceId of Object.keys(await checksSeenBy(pi, id))) await check(pi, id, referenceId, 'withdrawn', 'Test cleanup.');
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
  const northWorkspaceId = (await pi.get('/api/v1/workspaces')).json.activeWorkspaceId;
  await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  await clearEverything();
});

afterAll(async () => {
  await clearEverything();
});

describe('who may check citations over HTTP', () => {
  it('requires a session', async () => {
    const anonymous = new ApiClient();
    expect((await check(anonymous, lesson('dft-basics'), 'kohn-sham-1965', 'confirmed')).status).toBe(401);
    expect((await anonymous.get(`/api/v1/lessons/${lesson('dft-basics')}/reference-checks`)).status).toBe(401);
  });

  it('refuses a member and the owner with 403', async () => {
    for (const client of [student, owner]) {
      const response = await check(client, lesson('dft-basics'), 'kohn-sham-1965', 'confirmed');
      expect(response.status).toBe(403);
      expect(response.json.error.code).toBe('forbidden');
    }
    expect(await checksSeenBy(pi, lesson('dft-basics'))).toEqual({});
  });

  it('answers a guest 403 for a shared lesson and 404 for a hidden one', async () => {
    expect((await check(visitor, lesson('python-and-linux-first-steps'), 'python-tutorial', 'confirmed')).status).toBe(403);
    expect((await check(visitor, lesson('dft-basics'), 'kohn-sham-1965', 'confirmed')).status).toBe(404);
    expect((await visitor.get(`/api/v1/lessons/${lesson('dft-basics')}/reference-checks`)).status).toBe(404);
  });

  it('answers 404 to the PI of another workspace', async () => {
    expect((await check(harborPi, lesson('dft-basics'), 'kohn-sham-1965', 'confirmed')).status).toBe(404);
    expect((await harborPi.get(`/api/v1/lessons/${lesson('dft-basics')}/reference-checks`)).status).toBe(404);
  });

  it('refuses a request without a matching Origin', async () => {
    const path = `/api/v1/lessons/${lesson('dft-basics')}/reference-checks`;
    const body = { referenceId: 'kohn-sham-1965', outcome: 'confirmed' };
    expect((await pi.post(path, body, { origin: null })).status).toBe(403);
    expect((await pi.post(path, body, { origin: 'https://evil.example' })).status).toBe(403);
    expect(await checksSeenBy(pi, lesson('dft-basics'))).toEqual({});
  });

  it('validates the request and the citation', async () => {
    const id = lesson('dft-basics');
    expect((await check(pi, id, 'kohn-sham-1965', 'verified')).status).toBe(400);
    expect((await check(pi, id, 'Not A Slug', 'confirmed')).status).toBe(400);
    const noDescription = await check(pi, id, 'kohn-sham-1965', 'problem');
    expect(noDescription.status).toBe(400);
    expect(noDescription.json.error.details[0]).toEqual({ path: 'note', message: 'Describe the problem with the citation.' });
    expect((await check(pi, id, 'kohn-sham-1965', 'problem', '   ')).status).toBe(400);
    expect((await check(pi, id, 'kohn-sham-1965', 'confirmed', 'x'.repeat(2001))).status).toBe(400);
    // Well-formed ids that do not name a citation of this lesson.
    expect((await check(pi, id, 'no-such-reference', 'confirmed')).status).toBe(404);
    expect((await check(pi, id, 'gillespie-1976', 'confirmed')).status).toBe(404);
    expect((await check(pi, 'not-a-uuid', 'kohn-sham-1965', 'confirmed')).status).toBe(404);
    expect(await checksSeenBy(pi, id)).toEqual({});
  });
});

describe('checking citations as the PI', () => {
  it('records a confirmation, a problem and a withdrawal, and shows each state to readers', async () => {
    const id = lesson('dft-basics');
    const confirmed = await check(pi, id, 'kohn-sham-1965', 'confirmed', '  Compared with the journal page.  ');
    expect(confirmed.status).toBe(200);
    expect(confirmed.json.check).toMatchObject({ lessonId: id, lessonVersion: 1, referenceId: 'kohn-sham-1965', outcome: 'confirmed' });

    expect(await checksSeenBy(student, id)).toEqual({
      'kohn-sham-1965': {
        status: 'confirmed',
        note: 'Compared with the journal page.',
        checkedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        checkedByName: 'Dr. Alex Rivera (demo PI)',
        selfCheck: true,
      },
    });
    expect((await check(pi, id, 'kohn-sham-1965', 'confirmed')).status).toBe(409);

    // Confirming citations does not review the lesson, and reviewing the lesson does not confirm citations.
    expect((await student.get(`/api/v1/lessons/${id}`)).json.lesson.reviewStatus).toBe('draft');

    expect((await check(pi, id, 'pbe-1996', 'problem', 'The page range should be checked again.')).status).toBe(200);
    expect((await checksSeenBy(student, id))['pbe-1996']).toMatchObject({
      status: 'problem',
      note: 'The page range should be checked again.',
    });
    expect((await pi.get('/api/v1/reviews/queue')).json.summary.citations).toEqual({ confirmed: 1, problems: 1, total: seed.north.citations });
    const queued = (await pi.get('/api/v1/reviews/queue')).json.queue.lessons.find((l: { id: string }) => l.id === id);
    expect(queued.detail).toContain('Citations: 1 of 4 confirmed, 1 with a reported problem');

    expect((await check(pi, id, 'pbe-1996', 'withdrawn', 'Reported on the wrong citation.')).status).toBe(200);
    expect(Object.keys(await checksSeenBy(student, id))).toEqual(['kohn-sham-1965']);
    expect((await check(pi, id, 'pbe-1996', 'withdrawn')).status).toBe(409);

    const history = (await student.get(`/api/v1/lessons/${id}/reference-checks`)).json.history;
    expect(history.slice(0, 3).map((h: { referenceId: string; outcome: string }) => [h.referenceId, h.outcome])).toEqual([
      ['pbe-1996', 'withdrawn'],
      ['pbe-1996', 'problem'],
      ['kohn-sham-1965', 'confirmed'],
    ]);
    expect(history[0]).toMatchObject({ checkerName: 'Dr. Alex Rivera (demo PI)', note: 'Reported on the wrong citation.', lessonVersion: 1 });
  });

  it('shows a guest the state of a shared lesson’s citation without the checker’s name', async () => {
    const id = lesson('python-and-linux-first-steps');
    expect((await check(pi, id, 'bash-manual', 'confirmed')).status).toBe(200);
    expect((await checksSeenBy(visitor, id))['bash-manual']).toMatchObject({ status: 'confirmed', checkedByName: null });
    const history = (await visitor.get(`/api/v1/lessons/${id}/reference-checks`)).json.history;
    expect(history[0]).toMatchObject({ referenceId: 'bash-manual', outcome: 'confirmed', checkerName: null });
  });
});
