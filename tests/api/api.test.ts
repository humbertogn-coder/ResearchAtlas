import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { baseUrl, demo, demoPassword } from '../support/env';
import { seed } from '../support/seed-facts';
import { ApiClient, signedIn } from './client';

/**
 * HTTP-level tests of /api/v1 against a running instance of the web app
 * (ATLAS_TEST_BASE_URL, default http://localhost:3000) backed by the seeded
 * demo database. They change only the demo student's lesson progress and put
 * it back afterwards.
 */

interface LessonRow {
  id: string;
  slug: string;
  progress: string;
}

let student: ApiClient;
let pi: ApiClient;
let visitor: ApiClient;
let harborPi: ApiClient;
let northLessons: LessonRow[];
let harborLessons: LessonRow[];
let northWorkspaceId: string;
let harborWorkspaceId: string;

const lessonId = (list: LessonRow[], slug: string) => {
  const lesson = list.find((l) => l.slug === slug);
  if (!lesson) throw new Error(`lesson ${slug} not found`);
  return lesson.id;
};

beforeAll(async () => {
  const health = await fetch(`${baseUrl()}/api/v1/health`).catch(() => null);
  if (!health?.ok) throw new Error(`No web app is answering at ${baseUrl()}. Start it first (see README, "Tests").`);

  [student, pi, visitor, harborPi] = await Promise.all([
    signedIn(demo.northStudent),
    signedIn(demo.northPi),
    signedIn(demo.visitor),
    signedIn(demo.harborPi),
  ]);
  northLessons = (await student.get('/api/v1/lessons')).json.lessons;
  harborLessons = (await harborPi.get('/api/v1/lessons')).json.lessons;
  northWorkspaceId = (await student.get('/api/v1/workspaces')).json.activeWorkspaceId;
  harborWorkspaceId = (await harborPi.get('/api/v1/workspaces')).json.activeWorkspaceId;
});

describe('without a session', () => {
  it('answers the health check', async () => {
    const response = await new ApiClient().get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.json).toEqual({ status: 'ok' });
  });

  it.each([
    '/api/v1/me',
    '/api/v1/workspaces',
    '/api/v1/projects',
    '/api/v1/lessons',
    '/api/v1/learning-paths',
    '/api/v1/graph/neighborhood',
    '/api/v1/search?q=dft',
  ])('refuses GET %s with 401 and the standard error body', async (path) => {
    const response = await new ApiClient().get(path);
    expect(response.status).toBe(401);
    expect(response.json).toEqual({ error: { code: 'unauthenticated', message: 'Sign in to continue.' } });
  });

  it('refuses to read or write lesson data', async () => {
    const anonymous = new ApiClient();
    const id = lessonId(northLessons, 'dft-basics');
    expect((await anonymous.get(`/api/v1/lessons/${id}`)).status).toBe(401);
    expect((await anonymous.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' })).status).toBe(401);
  });

  it('redirects pages to the sign-in page', async () => {
    for (const path of ['/', '/learn', '/learn/lessons/dft-basics', '/search?q=dft', '/history']) {
      const response = await new ApiClient().get(path);
      expect([302, 303, 307, 308], path).toContain(response.status);
      expect(response.headers.get('location'), path).toMatch(/\/login$/);
    }
  });
});

describe('signing in', () => {
  it('rejects a wrong password and an unknown account with the same answer', async () => {
    const wrongPassword = await new ApiClient().login(demo.northStudent, 'definitely-not-the-password');
    const unknownAccount = await new ApiClient().login('nobody@atlas-demo.example', 'definitely-not-the-password');
    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(unknownAccount.json).toEqual(wrongPassword.json);
    expect(wrongPassword.headers.getSetCookie()).toEqual([]);
  });

  it('validates the request body', async () => {
    const client = new ApiClient();
    expect((await client.post('/api/v1/auth/login', { email: 'not-an-email', password: 'x' })).status).toBe(400);
    expect((await client.post('/api/v1/auth/login', { email: demo.northStudent })).status).toBe(400);
    const notJson = await client.post('/api/v1/auth/login', '{not json');
    expect(notJson.status).toBe(400);
    expect(notJson.json.error.code).toBe('bad_request');
  });

  it('marks the session cookie Secure only when the request arrived over https', async () => {
    const plain = await new ApiClient().login(demo.northStudent);
    expect(plain.headers.getSetCookie().find((c) => c.startsWith('ra_session='))).not.toMatch(/;\s*Secure/i);

    // What a tunnel or reverse proxy that terminates https sends to the app.
    const proxied = await new ApiClient().post(
      '/api/v1/auth/login',
      { email: demo.northStudent, password: demoPassword() },
      { headers: { 'x-forwarded-proto': 'https' } },
    );
    expect(proxied.status).toBe(200);
    expect(proxied.headers.getSetCookie().find((c) => c.startsWith('ra_session='))).toMatch(/;\s*Secure/i);
  });

  it('sets an HttpOnly, SameSite session cookie', async () => {
    const client = new ApiClient();
    const response = await client.login(demo.northStudent);
    expect(response.status).toBe(200);
    const cookie = response.headers.getSetCookie().find((c) => c.startsWith('ra_session='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(JSON.stringify(response.json)).not.toContain('password');
  });

  it('rejects a tampered session token', async () => {
    const client = await signedIn(demo.northStudent);
    const token = client.cookies.get('ra_session')!;
    const [header, payload, signature] = token.split('.') as [string, string, string];
    const forgedPayload = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString()), email: demo.northOwner }),
    ).toString('base64url');
    client.cookies.set('ra_session', `${header}.${forgedPayload}.${signature}`);
    expect((await client.get('/api/v1/me')).status).toBe(401);
  });

  it('rejects a well-formed token signed with another key, and an unsigned one', async () => {
    const realUserId = (await student.get('/api/v1/me')).json.user.id;
    const forged = await new SignJWT({ email: demo.northOwner })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(realUserId)
      .setIssuer('researchatlas')
      .setAudience('researchatlas-web')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(randomBytes(48));
    const client = new ApiClient();
    client.cookies.set('ra_session', forged);
    expect((await client.get('/api/v1/me')).status).toBe(401);

    const unsigned = [
      Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
      forged.split('.')[1],
      '',
    ].join('.');
    client.cookies.set('ra_session', unsigned);
    expect((await client.get('/api/v1/me')).status).toBe(401);
  });

  it('stops an address that keeps failing for one account, without locking that account elsewhere', async () => {
    const email = `ratelimit-${randomBytes(6).toString('hex')}@atlas-demo.example`;
    // Separate documentation addresses, so these failures do not count against the other tests.
    const octet = () => 1 + (randomBytes(1)[0]! % 250);
    const attacker = { 'x-forwarded-for': `203.0.113.${octet()}` };
    const elsewhere = { 'x-forwarded-for': `198.51.100.${octet()}` };
    const attempt = (headers: Record<string, string>) =>
      new ApiClient().post('/api/v1/auth/login', { email, password: 'wrong-password' }, { headers });

    const statuses: number[] = [];
    for (let i = 0; i < 9; i += 1) statuses.push((await attempt(attacker)).status);
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(statuses[8]).toBe(429);
    // The same account from another address is still answered normally.
    expect((await attempt(elsewhere)).status).toBe(401);
  });

  it('stops an address that spreads failures over many accounts', async () => {
    const address = { 'x-forwarded-for': `192.0.2.${1 + (randomBytes(1)[0]! % 250)}` };
    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) {
      const email = `spray-${randomBytes(6).toString('hex')}@atlas-demo.example`;
      statuses.push((await new ApiClient().post('/api/v1/auth/login', { email, password: 'wrong-password' }, { headers: address })).status);
    }
    expect(statuses.slice(0, 30)).toEqual(Array(30).fill(401));
    expect(statuses[30]).toBe(429);
  });

  it('ends the session on sign-out', async () => {
    const client = await signedIn(demo.northStudent);
    expect((await client.get('/api/v1/me')).status).toBe(200);
    expect((await client.post('/api/v1/auth/logout')).status).toBe(200);
    expect(client.cookies.has('ra_session')).toBe(false);
    expect((await client.get('/api/v1/me')).status).toBe(401);
  });
});

describe('cross-site request forgery', () => {
  it('refuses state-changing requests without an Origin header', async () => {
    const id = lessonId(northLessons, 'dft-basics');
    const response = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' }, { origin: null });
    expect(response.status).toBe(403);
    expect((await new ApiClient().request('POST', '/api/v1/auth/login', { body: { email: demo.northStudent, password: 'x' }, origin: null })).status).toBe(403);
  });

  it('refuses state-changing requests from another origin', async () => {
    const id = lessonId(northLessons, 'dft-basics');
    for (const origin of ['https://evil.example', 'null', 'http://localhost.evil.example:3000']) {
      const response = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' }, { origin });
      expect(response.status, origin).toBe(403);
    }
    expect((await student.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId }, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await student.get(`/api/v1/lessons/${id}/progress`)).json.progress.status).toBe('not_started');
  });
});

describe('workspace isolation over HTTP', () => {
  it('lists only the caller’s own workspaces', async () => {
    const response = await student.get('/api/v1/workspaces');
    expect(response.json.workspaces.map((w: { slug: string }) => w.slug)).toEqual(['northfield-materials']);
    expect(JSON.stringify(response.json)).not.toContain('harbor');
  });

  it('answers 404 for a lesson of another workspace, for reading and for writing', async () => {
    const foreign = lessonId(harborLessons, 'md-time-step');
    expect((await student.get(`/api/v1/lessons/${foreign}`)).status).toBe(404);
    expect((await student.get(`/api/v1/lessons/${foreign}/progress`)).status).toBe(404);
    const write = await student.put(`/api/v1/lessons/${foreign}/progress`, { status: 'completed' });
    expect(write.status).toBe(404);
    expect(write.json.error.code).toBe('not_found');
    // ...and nothing was written under the other workspace either.
    const seenByOwnerOfThatWorkspace = (await harborPi.get(`/api/v1/lessons/${foreign}/progress`)).json.progress;
    expect(seenByOwnerOfThatWorkspace.status).toBe('not_started');
  });

  it('answers 404 when the graph is centered on a concept of another workspace', async () => {
    const harborGraph = (await harborPi.get('/api/v1/graph/neighborhood')).json;
    const foreignNode = harborGraph.nodes[0].id;
    expect((await student.get(`/api/v1/graph/neighborhood?focus=${foreignNode}`)).status).toBe(404);
  });

  it('refuses to switch into a workspace the caller does not belong to', async () => {
    const response = await student.post('/api/v1/workspaces/select', { workspaceId: harborWorkspaceId });
    expect(response.status).toBe(404);
    expect((await student.get('/api/v1/workspaces')).json.activeWorkspaceId).toBe(northWorkspaceId);
  });

  it('ignores a forged workspace cookie', async () => {
    const client = await signedIn(demo.northStudent);
    client.cookies.set('ra_workspace', harborWorkspaceId);
    expect((await client.get('/api/v1/workspaces')).json.activeWorkspaceId).toBe(northWorkspaceId);
    const lessons = (await client.get('/api/v1/lessons')).json.lessons as LessonRow[];
    expect(lessons.map((l) => l.slug).sort()).toEqual(northLessons.map((l) => l.slug).sort());
    expect(lessons.some((l) => l.slug === 'md-time-step')).toBe(false);
  });

  it('never returns records of another workspace from search or the graph', async () => {
    const search = (await student.get('/api/v1/search?q=molecular')).json;
    const titles = search.results.map((r: { title: string }) => r.title);
    expect(titles).toContain('Molecular dynamics (MD)');
    // Titles that exist only in the other workspace.
    expect(titles).not.toContain('Molecular dynamics: the time step');
    expect(titles).not.toContain('Classical force fields');
    const graph = (await student.get('/api/v1/graph/neighborhood')).json;
    expect(graph.nodes).toHaveLength(seed.north.concepts);
    expect(graph.truncated).toBe(false);
    expect(graph.nodes.map((n: { slug: string }) => n.slug)).not.toContain('force-fields');
  });

  it('lets a member of two workspaces switch, and scopes every answer to the active one', async () => {
    const client = await signedIn(demo.visitor);
    const list = (await client.get('/api/v1/workspaces')).json;
    expect(list.workspaces).toHaveLength(2);

    expect((await client.post('/api/v1/workspaces/select', { workspaceId: harborWorkspaceId })).status).toBe(200);
    const inHarbor = (await client.get('/api/v1/lessons')).json.lessons as LessonRow[];
    expect(inHarbor.map((l) => l.slug)).toEqual(['md-time-step']);

    expect((await client.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId })).status).toBe(200);
    const inNorth = (await client.get('/api/v1/lessons')).json.lessons as LessonRow[];
    expect(inNorth.map((l) => l.slug)).toEqual(['python-and-linux-first-steps']);
    // A harbor lesson is not reachable while working in the other workspace.
    expect((await client.get(`/api/v1/lessons/${lessonId(harborLessons, 'md-time-step')}`)).status).toBe(404);
  });
});

describe('roles over HTTP', () => {
  beforeAll(async () => {
    await visitor.post('/api/v1/workspaces/select', { workspaceId: northWorkspaceId });
  });

  it('gives a guest only guest-shared lessons, concepts and no projects', async () => {
    const lessons = (await visitor.get('/api/v1/lessons')).json.lessons as LessonRow[];
    expect(lessons.map((l) => l.slug)).toEqual(['python-and-linux-first-steps']);
    expect((await visitor.get('/api/v1/graph/neighborhood')).json.nodes).toHaveLength(seed.north.guestSharedConcepts);
    expect((await visitor.get('/api/v1/projects')).json.projects).toEqual([]);
    expect((await visitor.get('/api/v1/search?q=DFT')).json.results).toEqual([]);
  });

  it('answers 404 when a guest asks for a lesson that was not shared with guests', async () => {
    const id = lessonId(northLessons, 'dft-basics');
    expect((await visitor.get(`/api/v1/lessons/${id}`)).status).toBe(404);
    expect((await visitor.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' })).status).toBe(404);
  });

  it('hides a restricted project from the PI and shows it to its member', async () => {
    const forPi = (await pi.get('/api/v1/projects')).json.projects.map((p: { slug: string }) => p.slug);
    const forStudent = (await student.get('/api/v1/projects')).json.projects.map((p: { slug: string }) => p.slug);
    expect(forPi).toEqual(['ion-transport-barriers']);
    expect(forStudent.sort()).toEqual(['ion-transport-barriers', 'restricted-screening-study']);
  });
});

describe('lesson content and progress', () => {
  it('returns a lesson with its structured body, prerequisites and citation checks', async () => {
    const response = await student.get(`/api/v1/lessons/${lessonId(northLessons, 'kmc-event-selection')}`);
    expect(response.status).toBe(200);
    const { lesson } = response.json;
    expect(lesson.widgetKey).toBe('kmc-event-selection');
    expect(Object.keys(lesson.body).sort()).toEqual(['assumptions', 'code', 'concept', 'example', 'objectives', 'references', 'theory']);
    expect(lesson.body.code).toContain('def select_event');
    expect(lesson.prerequisites.map((p: { concept: { title: string } }) => p.concept.title).sort()).toEqual([
      'Arrhenius rate expression',
      'Python for research scripting',
    ]);
    // A lesson cannot declare its own citations as checked; checks are separate records.
    expect(lesson.body.references.some((r: object) => 'verification' in r)).toBe(false);
    expect(typeof lesson.referenceChecks).toBe('object');
    expect(lesson.reviewStatus).toBe('draft');
    expect(lesson.isDemo).toBe(true);
  });

  it('saves progress, keeps it across sessions and shows it to nobody else', async () => {
    const id = lessonId(northLessons, 'arrhenius-rates');
    try {
      const started = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'in_progress' });
      expect(started.status).toBe(200);
      expect(started.json.progress).toMatchObject({ lessonId: id, status: 'in_progress', completedAt: null });
      expect(started.json.progress.startedAt).not.toBeNull();

      const completed = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'completed' });
      expect(completed.json.progress.status).toBe('completed');
      expect(completed.json.progress.completedAt).not.toBeNull();
      expect(completed.json.progress.startedAt).toBe(started.json.progress.startedAt);

      const laterSession = await signedIn(demo.northStudent);
      expect((await laterSession.get(`/api/v1/lessons/${id}/progress`)).json.progress.status).toBe('completed');
      const listed = (await laterSession.get('/api/v1/lessons')).json.lessons as LessonRow[];
      expect(listed.find((l) => l.id === id)?.progress).toBe('completed');
      const paths = (await laterSession.get('/api/v1/learning-paths')).json.paths as { slug: string; steps: { lesson: { id: string; progress: string } }[] }[];
      const path = paths.find((p) => p.slug === 'computational-materials-onboarding')!;
      expect(path.steps.find((s) => s.lesson.id === id)?.lesson.progress).toBe('completed');

      // Same lesson, other people: their own status, never the student's.
      expect((await pi.get(`/api/v1/lessons/${id}/progress`)).json.progress.status).toBe('not_started');
      const piList = (await pi.get('/api/v1/lessons')).json.lessons as LessonRow[];
      expect(piList.every((l) => l.progress === 'not_started')).toBe(true);
    } finally {
      const cleared = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'not_started' });
      expect(cleared.json.progress).toMatchObject({ status: 'not_started', startedAt: null, completedAt: null });
    }
  });

  it('validates input and bounds graph queries', async () => {
    const id = lessonId(northLessons, 'dft-basics');
    const badStatus = await student.put(`/api/v1/lessons/${id}/progress`, { status: 'done' });
    expect(badStatus.status).toBe(400);
    expect(badStatus.json.error.details[0].path).toBe('status');
    expect((await student.put(`/api/v1/lessons/${id}/progress`, {})).status).toBe(400);
    expect((await student.get('/api/v1/lessons/not-a-uuid')).status).toBe(404);
    expect((await student.get("/api/v1/lessons/1' or '1'='1")).status).toBe(404);
    expect((await student.get('/api/v1/graph/neighborhood?depth=3')).status).toBe(400);
    expect((await student.get('/api/v1/graph/neighborhood?types=concept,secret')).status).toBe(400);
    expect((await student.get('/api/v1/search?q=a')).status).toBe(400);
    expect((await student.get('/api/v1/search?q=dft&limit=1000')).status).toBe(400);
  });

  it('returns a bounded neighborhood around a focus concept', async () => {
    const all = (await student.get('/api/v1/graph/neighborhood')).json;
    const kmc = all.nodes.find((n: { slug: string }) => n.slug === 'kinetic-monte-carlo');
    const oneHop = (await student.get(`/api/v1/graph/neighborhood?focus=${kmc.id}&depth=1`)).json;
    expect(oneHop.nodes.map((n: { slug: string }) => n.slug).sort()).toEqual([...seed.north.kmcNeighborhood]);
    expect(oneHop.nodes.find((n: { slug: string }) => n.slug === 'kinetic-monte-carlo').distance).toBe(0);
    expect(oneHop.truncated).toBe(false);
    const ids = new Set(oneHop.nodes.map((n: { id: string }) => n.id));
    expect(oneHop.edges.every((e: { source: string; target: string }) => ids.has(e.source) && ids.has(e.target))).toBe(true);
    const twoHops = (await student.get(`/api/v1/graph/neighborhood?focus=${kmc.id}&depth=2`)).json;
    expect(twoHops.nodes.length).toBeGreaterThan(oneHop.nodes.length);
    expect(Math.max(...twoHops.nodes.map((n: { distance: number }) => n.distance))).toBe(2);
  });

  it('treats search input as text, not as SQL or a pattern', async () => {
    for (const q of ["%'; drop table lessons; --", '%%', '__', "a' or '1'='1", '<script>alert(1)</script>']) {
      const response = await student.get(`/api/v1/search?q=${encodeURIComponent(q)}`);
      expect(response.status, q).toBe(200);
      expect(response.json.results, q).toEqual([]);
    }
    expect((await student.get('/api/v1/lessons')).json.lessons).toHaveLength(seed.north.lessons);
  });
});

describe('response headers', () => {
  it('marks API responses as non-cacheable and sets basic security headers', async () => {
    const api = await student.get('/api/v1/me');
    expect(api.headers.get('cache-control')).toBe('no-store');
    expect(api.headers.get('x-content-type-options')).toBe('nosniff');
    expect(api.headers.get('x-frame-options')).toBe('DENY');
    expect(api.headers.get('x-powered-by')).toBeNull();
    const page = await new ApiClient().get('/login');
    expect(page.headers.get('x-frame-options')).toBe('DENY');
    expect(page.headers.get('referrer-policy')).toBe('same-origin');
  });
});
