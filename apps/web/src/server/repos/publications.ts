import 'server-only';
import type { AccessLevel, DatePrecision, GroupRelation, PublicationType, ReviewStatus } from '@research-atlas/domain';
import type { Db } from '../db';

export interface PublicationAuthor {
  position: number;
  name: string;
  /** As printed on the publication. Not a statement about workspace membership. */
  affiliation: string;
}

export interface PublicationSummary {
  id: string;
  title: string;
  type: PublicationType;
  /** YYYY-MM-DD; show it with `datePrecision`. */
  publishedOn: string;
  datePrecision: DatePrecision;
  year: number;
  venue: string;
  doi: string | null;
  groupRelation: GroupRelation;
  /** Id of the published record when this one is an earlier version of it. */
  versionOf: string | null;
  reviewStatus: ReviewStatus;
  isDemo: boolean;
  authors: PublicationAuthor[];
}

export interface PublicationDetail extends PublicationSummary {
  access: AccessLevel;
  source: string;
  sourceNote: string;
  publishedVersion: { id: string; title: string; type: PublicationType } | null;
  earlierVersions: { id: string; title: string; type: PublicationType; publishedOn: string; datePrecision: DatePrecision }[];
}

interface Row {
  id: string;
  title: string;
  type: PublicationType;
  published_on: string;
  date_precision: DatePrecision;
  year: number;
  venue: string;
  doi: string | null;
  group_relation: GroupRelation;
  version_of: string | null;
  review_status: ReviewStatus;
  is_demo: boolean;
  authors: PublicationAuthor[];
}

const COLUMNS = `p.id, p.title, p.type, to_char(p.published_on, 'YYYY-MM-DD') as published_on, p.date_precision,
  extract(year from p.published_on)::int as year, p.venue, p.doi, p.group_relation, p.version_of, p.review_status, p.is_demo,
  coalesce((
    select jsonb_agg(jsonb_build_object('position', a.position, 'name', a.display_name, 'affiliation', a.affiliation) order by a.position)
    from public.publication_authors a where a.publication_id = p.id
  ), '[]'::jsonb) as authors`;

const toSummary = (row: Row): PublicationSummary => ({
  id: row.id,
  title: row.title,
  type: row.type,
  publishedOn: row.published_on,
  datePrecision: row.date_precision,
  year: row.year,
  venue: row.venue,
  doi: row.doi,
  groupRelation: row.group_relation,
  versionOf: row.version_of,
  reviewStatus: row.review_status,
  isDemo: row.is_demo,
  authors: row.authors,
});

/** Records of a workspace, newest first. Row-level security decides which ones the caller sees. */
export async function listPublications(
  db: Db,
  workspaceId: string,
  options: { year?: number; limit: number; offset: number },
): Promise<{ publications: PublicationSummary[]; total: number }> {
  const params: unknown[] = [workspaceId];
  let filter = '';
  if (options.year !== undefined) {
    params.push(options.year);
    filter = ` and extract(year from p.published_on)::int = $${params.length}`;
  }
  const total = await db.query<{ n: string }>(`select count(*) as n from public.publications p where p.workspace_id = $1${filter}`, params);
  params.push(options.limit, options.offset);
  const { rows } = await db.query<Row>(
    `select ${COLUMNS}
     from public.publications p
     where p.workspace_id = $1${filter}
     order by p.published_on desc, p.title
     limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  return { publications: rows.map(toSummary), total: Number(total.rows[0]!.n) };
}

export interface CatalogCoverage {
  records: number;
  /** Records that are not an earlier version of another record. */
  works: number;
  withDoi: number;
  unverifiedRelation: number;
  years: { year: number; versionOf: string | null }[];
}

/** Numbers that say what the catalog holds, computed over everything the caller can read. */
export async function getCatalogCoverage(db: Db, workspaceId: string): Promise<CatalogCoverage> {
  const { rows } = await db.query<{ year: number; version_of: string | null; doi: string | null; group_relation: GroupRelation }>(
    `select extract(year from p.published_on)::int as year, p.version_of, p.doi, p.group_relation
     from public.publications p where p.workspace_id = $1 limit 5000`,
    [workspaceId],
  );
  return {
    records: rows.length,
    works: rows.filter((row) => row.version_of === null).length,
    withDoi: rows.filter((row) => row.doi !== null).length,
    unverifiedRelation: rows.filter((row) => row.group_relation === 'unverified').length,
    years: rows.map((row) => ({ year: row.year, versionOf: row.version_of })),
  };
}

export async function getPublication(db: Db, workspaceId: string, id: string): Promise<PublicationDetail | null> {
  const { rows } = await db.query<Row & { access: AccessLevel; source: string; source_note: string }>(
    `select ${COLUMNS}, p.access, p.source, p.source_note
     from public.publications p where p.workspace_id = $1 and p.id = $2`,
    [workspaceId, id],
  );
  const row = rows[0];
  if (!row) return null;
  const published = row.version_of
    ? await db.query<{ id: string; title: string; type: PublicationType }>('select id, title, type from public.publications where id = $1', [row.version_of])
    : null;
  const earlier = await db.query<{ id: string; title: string; type: PublicationType; published_on: string; date_precision: DatePrecision }>(
    `select id, title, type, to_char(published_on, 'YYYY-MM-DD') as published_on, date_precision
     from public.publications where version_of = $1 order by published_on`,
    [id],
  );
  return {
    ...toSummary(row),
    access: row.access,
    source: row.source,
    sourceNote: row.source_note,
    publishedVersion: published?.rows[0] ?? null,
    earlierVersions: earlier.rows.map((v) => ({ id: v.id, title: v.title, type: v.type, publishedOn: v.published_on, datePrecision: v.date_precision })),
  };
}
