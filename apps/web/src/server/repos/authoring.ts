import 'server-only';
import type {
  AccessLevel,
  ConceptInput,
  ConceptUpdate,
  EntityType,
  LinkInput,
  RelationType,
  ReviewStatus,
} from '@research-atlas/domain';
import type { Db } from '../db';

export type AuthoringFailure = { ok: false; reason: 'not_found' | 'forbidden' | 'conflict' | 'bad_request'; message: string };
export type AuthoringResult<T> = ({ ok: true } & T) | AuthoringFailure;

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`;

/**
 * Run one of the authoring functions of migration 0005 and translate its
 * answer. The database is the authority; the messages it raises for invalid
 * input and conflicts are written for people and are passed on.
 */
export async function attempt<T>(db: Db, run: () => Promise<T>): Promise<AuthoringResult<{ value: T }>> {
  await db.query('savepoint authoring');
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    await db.query('rollback to savepoint authoring');
    const { code, message } = error as { code?: string; message: string };
    switch (code) {
      case 'P0002':
        return { ok: false, reason: 'not_found', message: 'Not found.' };
      case '42501':
        return { ok: false, reason: 'forbidden', message: 'Only curators of this workspace can change its learning content.' };
      case '22023':
      case 'RA422':
        return { ok: false, reason: 'bad_request', message: sentence(message) };
      case 'RA409':
        return { ok: false, reason: 'conflict', message: sentence(message) };
      default:
        throw error;
    }
  }
}

const inWorkspace = async (db: Db, table: 'entities' | 'relationships', workspaceId: string, id: string) =>
  (await db.query(`select 1 from public.${table} where workspace_id = $1 and id = $2`, [workspaceId, id])).rowCount === 1;

const NOT_FOUND: AuthoringFailure = { ok: false, reason: 'not_found', message: 'Not found.' };

export async function createConcept(db: Db, workspaceId: string, input: ConceptInput) {
  const result = await attempt(db, async () => {
    const { rows } = await db.query<{ id: string; slug: string; version: number }>(
      `select id, slug, version
       from app.create_concept($1, $2::public.entity_type, $3, $4, $5::text[], $6::public.access_level)`,
      [workspaceId, input.type, input.title, input.summary, input.tags, input.access],
    );
    return rows[0]!;
  });
  return result.ok ? ({ ok: true, ...result.value } as const) : result;
}

export async function updateConcept(db: Db, workspaceId: string, id: string, input: ConceptUpdate) {
  if (!(await inWorkspace(db, 'entities', workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, async () => {
    const { rows } = await db.query<{ id: string; version: number; review_status: ReviewStatus }>(
      `select id, version, review_status
       from app.update_concept($1, $2, $3::public.entity_type, $4, $5, $6::text[], $7::public.access_level, $8)`,
      [id, input.expectedVersion, input.type, input.title, input.summary, input.tags, input.access, input.changeNote],
    );
    return rows[0]!;
  });
  return result.ok
    ? ({ ok: true, id: result.value.id, version: result.value.version, reviewStatus: result.value.review_status } as const)
    : result;
}

export async function deleteConcept(db: Db, workspaceId: string, id: string) {
  if (!(await inWorkspace(db, 'entities', workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, () => db.query('select app.delete_concept($1)', [id]));
  return result.ok ? ({ ok: true } as const) : result;
}

export async function createLink(db: Db, workspaceId: string, input: LinkInput) {
  const result = await attempt(db, async () => {
    const { rows } = await db.query<{ id: string }>(
      `select id from app.create_link($1, $2, $3, $4::public.relation_type, $5, $6::public.access_level)`,
      [workspaceId, input.sourceId, input.targetId, input.type, input.rationale, input.access],
    );
    return rows[0]!;
  });
  return result.ok ? ({ ok: true, id: result.value.id } as const) : result;
}

export async function deleteLink(db: Db, workspaceId: string, id: string) {
  if (!(await inWorkspace(db, 'relationships', workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, () => db.query('select app.delete_link($1)', [id]));
  return result.ok ? ({ ok: true } as const) : result;
}

export interface ConceptLink {
  id: string;
  type: RelationType;
  /** 'out': this concept is the source of the link; 'in': it is the target. */
  direction: 'out' | 'in';
  other: { id: string; title: string };
  rationale: string;
  reviewStatus: ReviewStatus;
}

export interface ConceptDetail {
  id: string;
  slug: string;
  type: EntityType;
  title: string;
  summary: string;
  tags: string[];
  access: AccessLevel;
  version: number;
  reviewStatus: ReviewStatus;
  reviewedAt: string | null;
  reviewedByName: string | null;
  isDemo: boolean;
  lessons: { slug: string; title: string }[];
  links: ConceptLink[];
  /** Edit history, newest first. Empty for guests. */
  versions: { version: number; title: string; changeNote: string; editedByName: string | null; createdAt: string }[];
}

export async function getConcept(db: Db, workspaceId: string, id: string): Promise<ConceptDetail | null> {
  const entity = await db.query<{
    id: string;
    slug: string;
    type: EntityType;
    title: string;
    summary: string;
    tags: string[];
    access: AccessLevel;
    version: number;
    review_status: ReviewStatus;
    reviewed_at: Date | null;
    reviewed_by_name: string | null;
    is_demo: boolean;
  }>(
    `select e.id, e.slug, e.type, e.title, e.summary, e.tags, e.access, e.version, e.review_status, e.reviewed_at,
            p.display_name as reviewed_by_name, e.is_demo
     from public.entities e
     left join public.profiles p on p.id = e.reviewed_by
     where e.workspace_id = $1 and e.id = $2`,
    [workspaceId, id],
  );
  const row = entity.rows[0];
  if (!row) return null;

  const lessons = await db.query<{ slug: string; title: string }>(
    'select slug, title from public.lessons where workspace_id = $1 and concept_id = $2 order by title',
    [workspaceId, id],
  );
  const links = await db.query<{
    id: string;
    type: RelationType;
    source_id: string;
    other_id: string;
    other_title: string;
    rationale: string;
    review_status: ReviewStatus;
  }>(
    `select r.id, r.type, r.source_id, o.id as other_id, o.title as other_title, r.rationale, r.review_status
     from public.relationships r
     join public.entities o on o.id = case when r.source_id = $2 then r.target_id else r.source_id end
     where r.workspace_id = $1 and (r.source_id = $2 or r.target_id = $2)
     order by r.type, o.title`,
    [workspaceId, id],
  );
  const versions = await db.query<{ version: number; title: string; change_note: string; edited_by_name: string | null; created_at: Date }>(
    `select v.version, v.title, v.change_note, p.display_name as edited_by_name, v.created_at
     from public.entity_versions v
     left join public.profiles p on p.id = v.edited_by
     where v.workspace_id = $1 and v.entity_id = $2
     order by v.version desc
     limit 50`,
    [workspaceId, id],
  );

  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    title: row.title,
    summary: row.summary,
    tags: row.tags,
    access: row.access,
    version: row.version,
    reviewStatus: row.review_status,
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    reviewedByName: row.reviewed_by_name,
    isDemo: row.is_demo,
    lessons: lessons.rows,
    links: links.rows.map((link) => ({
      id: link.id,
      type: link.type,
      direction: link.source_id === id ? 'out' : 'in',
      other: { id: link.other_id, title: link.other_title },
      rationale: link.rationale,
      reviewStatus: link.review_status,
    })),
    versions: versions.rows.map((v) => ({
      version: v.version,
      title: v.title,
      changeNote: v.change_note,
      editedByName: v.edited_by_name,
      createdAt: v.created_at.toISOString(),
    })),
  };
}

/** Titles of every concept the caller can read, for link pickers. */
export async function listConceptTitles(db: Db, workspaceId: string): Promise<{ id: string; title: string }[]> {
  const { rows } = await db.query<{ id: string; title: string }>(
    `select id, title from public.entities
     where workspace_id = $1 and type in ('concept', 'method', 'software', 'material')
     order by title limit 500`,
    [workspaceId],
  );
  return rows;
}
