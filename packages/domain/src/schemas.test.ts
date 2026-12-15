import { describe, expect, it } from 'vitest';
import {
  UNCHECKED_REFERENCE,
  conceptInputSchema,
  conceptUpdateSchema,
  linkInputSchema,
  parseTags,
  availableReferenceOutcomes,
  availableReviewDecision,
  canCurateContent,
  canManageMembers,
  canReviewContent,
  memberRightsAreFixed,
  memberRightsSchema,
  workspaceRoles,
  filterGraph,
  lessonBodySchema,
  lessonInputSchema,
  lessonUpdateSchema,
  parseLines,
  suggestReferenceId,
  loginInputSchema,
  neighborhoodQuerySchema,
  prerequisitesOf,
  progressInputSchema,
  referenceCheckInputSchema,
  reviewInputSchema,
  summarizeReferenceChecks,
  searchQuerySchema,
  summarizePathProgress,
  unlockedBy,
  type GraphEdge,
  type GraphNode,
} from './index';

const node = (id: string, overrides: Partial<GraphNode> = {}): GraphNode => ({
  id,
  slug: id,
  type: 'concept',
  title: id,
  summary: '',
  tags: [],
  access: 'workspace',
  reviewStatus: 'draft',
  reviewedAt: null,
  reviewedByName: null,
  isDemo: true,
  distance: null,
  lessons: [],
  ...overrides,
});
const edge = (source: string, target: string, type: GraphEdge['type'] = 'requires'): GraphEdge => ({
  id: `${source}-${target}`,
  source,
  target,
  type,
  rationale: `${source} ${type} ${target}`,
  reviewStatus: 'draft',
});

describe('request schemas', () => {
  it('normalizes the login email', () => {
    const parsed = loginInputSchema.parse({ email: '  Student.North@Atlas-Demo.example ', password: 'x' });
    expect(parsed.email).toBe('student.north@atlas-demo.example');
  });

  it('rejects malformed login input', () => {
    expect(loginInputSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
    expect(loginInputSchema.safeParse({ email: 'a@b.example', password: '' }).success).toBe(false);
  });

  it('only accepts known progress states', () => {
    expect(progressInputSchema.safeParse({ status: 'completed' }).success).toBe(true);
    expect(progressInputSchema.safeParse({ status: 'done' }).success).toBe(false);
  });

  it('bounds graph depth and parses type lists', () => {
    expect(neighborhoodQuerySchema.parse({}).depth).toBe(1);
    expect(neighborhoodQuerySchema.parse({ depth: '2', types: 'concept, method' })).toMatchObject({
      depth: 2,
      types: ['concept', 'method'],
    });
    expect(neighborhoodQuerySchema.safeParse({ depth: '3' }).success).toBe(false);
    expect(neighborhoodQuerySchema.safeParse({ types: 'concept,unknown' }).success).toBe(false);
    expect(neighborhoodQuerySchema.safeParse({ focus: 'abc' }).success).toBe(false);
  });

  it('requires a minimal search term and caps the page size', () => {
    expect(searchQuerySchema.safeParse({ q: 'a' }).success).toBe(false);
    expect(searchQuerySchema.parse({ q: ' dft ' })).toEqual({ q: 'dft', limit: 20 });
    expect(searchQuerySchema.safeParse({ q: 'dft', limit: '500' }).success).toBe(false);
  });
});

describe('review rules', () => {
  it('offers one decision per state, and none for closed states', () => {
    expect(availableReviewDecision('draft')).toBe('approved');
    expect(availableReviewDecision('proposed')).toBe('approved');
    expect(availableReviewDecision('reviewed')).toBe('reopened');
    expect(availableReviewDecision('superseded')).toBeNull();
    expect(availableReviewDecision('rejected')).toBeNull();
  });

  it('makes the PI a reviewer by role, others by designation, and never a guest', () => {
    expect(canReviewContent('pi', false)).toBe(true);
    expect(canReviewContent('member', false)).toBe(false);
    expect(canReviewContent('member', true)).toBe(true);
    expect(canReviewContent('owner', false)).toBe(false);
    expect(canReviewContent('admin', true)).toBe(true);
    expect(canReviewContent('guest', true)).toBe(false);
  });

  it('validates a review request and trims the note', () => {
    const id = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';
    expect(reviewInputSchema.parse({ targetType: 'lesson', targetId: id, decision: 'approved', note: '  ok  ' })).toEqual({
      targetType: 'lesson',
      targetId: id,
      decision: 'approved',
      note: 'ok',
    });
    expect(reviewInputSchema.parse({ targetType: 'entity', targetId: id, decision: 'reopened' }).note).toBe('');
    expect(reviewInputSchema.safeParse({ targetType: 'project', targetId: id, decision: 'approved' }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ targetType: 'entity', targetId: id, decision: 'rejected' }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ targetType: 'entity', targetId: 'x', decision: 'approved' }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ targetType: 'entity', targetId: id, decision: 'approved', note: 'x'.repeat(2001) }).success).toBe(false);
  });
});

describe('authoring input', () => {
  const id = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';
  const other = '4a3c9d2f-6e5b-4f7a-8b8c-2d3e4f5a6b7c';

  it('turns typed topics into tags', () => {
    expect(parseTags('Kinetics,  Machine learning , kinetics, ,--, Électrolytes')).toEqual(['kinetics', 'machine-learning', 'lectrolytes']);
    expect(parseTags('')).toEqual([]);
    expect(parseTags('x'.repeat(60))).toEqual(['x'.repeat(40)]);
  });

  it('validates a concept', () => {
    expect(conceptInputSchema.parse({ type: 'method', title: '  Umbrella sampling ' })).toEqual({
      type: 'method',
      title: 'Umbrella sampling',
      summary: '',
      tags: [],
      access: 'workspace',
    });
    expect(conceptInputSchema.safeParse({ type: 'publication', title: 'x' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ type: 'concept', title: '   ' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ type: 'concept', title: 'x', access: 'personal' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ type: 'concept', title: 'x', tags: ['Not A Tag'] }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ type: 'concept', title: 'x', tags: Array(9).fill('a') }).success).toBe(false);
  });

  it('requires the base version for an edit', () => {
    expect(conceptUpdateSchema.safeParse({ type: 'concept', title: 'x' }).success).toBe(false);
    expect(conceptUpdateSchema.parse({ type: 'concept', title: 'x', expectedVersion: 3 }).changeNote).toBe('');
  });

  it('validates a link and requires a reason', () => {
    const link = { sourceId: id, targetId: other, type: 'requires', rationale: ' Needed first. ' };
    expect(linkInputSchema.parse(link)).toMatchObject({ rationale: 'Needed first.', access: 'workspace' });
    expect(linkInputSchema.safeParse({ ...link, rationale: ' ' }).success).toBe(false);
    expect(linkInputSchema.safeParse({ ...link, type: 'cites' }).success).toBe(false);
    expect(linkInputSchema.safeParse({ ...link, targetId: id }).success).toBe(false);
  });
});

describe('citation checks', () => {
  it('offers the outcomes that would change the state', () => {
    expect(availableReferenceOutcomes('unchecked')).toEqual(['confirmed', 'problem']);
    expect(availableReferenceOutcomes('confirmed')).toEqual(['problem', 'withdrawn']);
    expect(availableReferenceOutcomes('problem')).toEqual(['confirmed', 'withdrawn']);
  });

  it('counts references without a recorded check as unchecked', () => {
    const confirmed = { ...UNCHECKED_REFERENCE, status: 'confirmed' as const };
    const problem = { ...UNCHECKED_REFERENCE, status: 'problem' as const, note: 'Wrong year.' };
    expect(summarizeReferenceChecks(['a', 'b', 'c', 'd'], { a: confirmed, b: problem, zzz: confirmed })).toEqual({
      total: 4,
      confirmed: 1,
      problems: 1,
      unchecked: 2,
    });
    expect(summarizeReferenceChecks([], {})).toEqual({ total: 0, confirmed: 0, problems: 0, unchecked: 0 });
  });

  it('requires a description when a problem is reported', () => {
    expect(referenceCheckInputSchema.safeParse({ referenceId: 'kohn-sham-1965', outcome: 'problem' }).success).toBe(false);
    expect(referenceCheckInputSchema.safeParse({ referenceId: 'kohn-sham-1965', outcome: 'problem', note: '   ' }).success).toBe(false);
    expect(referenceCheckInputSchema.parse({ referenceId: 'kohn-sham-1965', outcome: 'problem', note: ' Wrong pages. ' }).note).toBe('Wrong pages.');
    expect(referenceCheckInputSchema.parse({ referenceId: 'kohn-sham-1965', outcome: 'confirmed' }).note).toBe('');
    expect(referenceCheckInputSchema.safeParse({ referenceId: 'Bad Id', outcome: 'confirmed' }).success).toBe(false);
    expect(referenceCheckInputSchema.safeParse({ referenceId: 'kohn-sham-1965', outcome: 'verified' }).success).toBe(false);
  });
});

describe('lessonBodySchema', () => {
  const valid = {
    objectives: ['Understand X'],
    assumptions: [],
    concept: 'c',
    theory: 't',
    code: 'k',
    example: 'e',
    references: [{ id: 'ref-1', citation: 'A. Author (2000).', doi: '10.1000/xyz123', url: null }],
  };

  it('accepts a complete body', () => {
    expect(lessonBodySchema.safeParse(valid).success).toBe(true);
  });

  it('does not let a lesson declare its own citations as checked', () => {
    const claimed = { ...valid, references: [{ ...valid.references[0], verification: 'verified' }] };
    expect(lessonBodySchema.parse(claimed).references[0]).not.toHaveProperty('verification');
  });

  it('rejects missing sections, bad DOIs and non-https links', () => {
    expect(lessonBodySchema.safeParse({ ...valid, theory: undefined }).success).toBe(false);
    expect(
      lessonBodySchema.safeParse({ ...valid, references: [{ ...valid.references[0], doi: 'doi:10.1/x' }] }).success,
    ).toBe(false);
    expect(
      lessonBodySchema.safeParse({ ...valid, references: [{ ...valid.references[0], url: 'javascript:alert(1)' }] }).success,
    ).toBe(false);
  });
});

describe('lesson authoring input', () => {
  const body = {
    objectives: ['Explain X'],
    assumptions: [],
    concept: 'c',
    theory: 't',
    code: 'k',
    example: 'e',
    references: [{ id: 'ref-1', citation: 'A. Author (2000).', doi: null, url: null }],
  };
  const lesson = {
    conceptId: '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
    title: ' Umbrella sampling in practice ',
    level: 'intermediate',
    estimatedMinutes: 20,
    license: 'CC BY 4.0',
    body,
  };

  it('validates a new lesson and fills the defaults', () => {
    expect(lessonInputSchema.parse(lesson)).toMatchObject({
      title: 'Umbrella sampling in practice',
      summary: '',
      widgetKey: null,
      access: 'workspace',
    });
    expect(lessonInputSchema.safeParse({ ...lesson, level: 'expert' }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, estimatedMinutes: 0 }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, widgetKey: 'unknown-widget' }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, access: 'personal' }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, license: ' ' }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, body: { ...body, theory: '  ' } }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...lesson, body: { ...body, objectives: [] } }).success).toBe(false);
  });

  it('refuses two references with the same id', () => {
    const twice = { ...body, references: [body.references[0], body.references[0]] };
    expect(lessonBodySchema.safeParse(twice).success).toBe(false);
  });

  it('requires the base version for a new version', () => {
    const fields = Object.fromEntries(Object.entries(lesson).filter(([key]) => key !== 'conceptId'));
    expect(lessonUpdateSchema.safeParse(fields).success).toBe(false);
    expect(lessonUpdateSchema.parse({ ...fields, expectedVersion: 2 }).changeNote).toBe('');
  });

  it('turns lines into list entries', () => {
    expect(parseLines('- First\n\n  2. Second  \n* Third\nFourth')).toEqual(['First', 'Second', 'Third', 'Fourth']);
    expect(parseLines('  \n')).toEqual([]);
  });

  it('suggests reference ids that do not collide', () => {
    expect(suggestReferenceId('Kohn, W., & Sham, L. J. (1965). Self-consistent equations.', [])).toBe('kohn-1965');
    expect(suggestReferenceId('Kohn, W. (1965). Another paper.', ['kohn-1965'])).toBe('kohn-1965-2');
    expect(suggestReferenceId('The Python Tutorial', [])).toBe('the');
    expect(suggestReferenceId('', [])).toBe('reference');
  });
});

describe('summarizePathProgress', () => {
  it('finds the next unfinished step', () => {
    expect(summarizePathProgress(['completed', 'in_progress', 'not_started'])).toEqual({
      total: 3,
      completed: 1,
      inProgress: 1,
      nextIndex: 1,
    });
  });

  it('reports no next step when everything is completed or the path is empty', () => {
    expect(summarizePathProgress(['completed', 'completed']).nextIndex).toBeNull();
    expect(summarizePathProgress([])).toEqual({ total: 0, completed: 0, inProgress: 0, nextIndex: null });
  });
});

describe('graph helpers', () => {
  const graph = {
    nodes: [node('dft', { type: 'method', tags: ['electronic-structure'] }), node('qm', { tags: ['theory'] }), node('xc'), node('hpc')],
    edges: [edge('dft', 'qm'), edge('xc', 'dft'), edge('dft', 'hpc', 'uses')],
  };

  it('lists direct prerequisites and what a node unlocks, ignoring other edge types', () => {
    expect(prerequisitesOf('dft', graph).map((link) => link.node.id)).toEqual(['qm']);
    expect(unlockedBy('dft', graph).map((link) => link.node.id)).toEqual(['xc']);
    expect(prerequisitesOf('hpc', graph)).toEqual([]);
  });

  it('drops edges whose endpoints were filtered out', () => {
    const filtered = filterGraph(graph, { types: ['method'], tags: [], relationTypes: [] });
    expect(filtered.nodes.map((n) => n.id)).toEqual(['dft']);
    expect(filtered.edges).toEqual([]);
  });

  it('filters by tag and by relation type', () => {
    expect(filterGraph(graph, { types: [], tags: ['theory'], relationTypes: [] }).nodes.map((n) => n.id)).toEqual(['qm']);
    const usesOnly = filterGraph(graph, { types: [], tags: [], relationTypes: ['uses'] });
    expect(usesOnly.nodes).toHaveLength(4);
    expect(usesOnly.edges.map((e) => e.type)).toEqual(['uses']);
  });
});

describe('member rights', () => {
  it('lets the owner, an admin and the PI designate, and nobody else', () => {
    expect(workspaceRoles.filter(canManageMembers)).toEqual(['owner', 'admin', 'pi']);
  });

  it('treats the PI as reviewer and curator by role and guests as neither', () => {
    expect(canCurateContent('pi', false)).toBe(true);
    expect(canCurateContent('member', false)).toBe(false);
    expect(canCurateContent('member', true)).toBe(true);
    expect(canCurateContent('guest', true)).toBe(false);
    expect(memberRightsAreFixed('pi')).toBe('by_role');
    expect(memberRightsAreFixed('guest')).toBe('guest');
    expect(memberRightsAreFixed('owner')).toBeNull();
  });

  it('requires both rights to be stated as booleans', () => {
    expect(memberRightsSchema.safeParse({ canReview: true, canCurate: false }).success).toBe(true);
    expect(memberRightsSchema.safeParse({ canReview: true }).success).toBe(false);
    expect(memberRightsSchema.safeParse({ canReview: 'yes', canCurate: false }).success).toBe(false);
  });
});
