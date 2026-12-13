import 'server-only';
import type { EntityType, ProjectRole } from '@research-atlas/domain';
import type { Db } from '../db';

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  summary: string;
  visibility: 'workspace' | 'restricted';
  status: string;
  isDemo: boolean;
  myRole: ProjectRole | null;
}

export async function listProjects(db: Db, workspaceId: string): Promise<ProjectSummary[]> {
  const { rows } = await db.query<{
    id: string;
    slug: string;
    name: string;
    summary: string;
    visibility: 'workspace' | 'restricted';
    status: string;
    is_demo: boolean;
    my_role: ProjectRole | null;
  }>(
    `select p.id, p.slug, p.name, p.summary, p.visibility, p.status, p.is_demo, pm.role as my_role
     from public.projects p
     left join public.project_memberships pm on pm.project_id = p.id and pm.user_id = auth.uid()
     where p.workspace_id = $1
     order by p.name
     limit 200`,
    [workspaceId],
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    visibility: row.visibility,
    status: row.status,
    isDemo: row.is_demo,
    myRole: row.my_role,
  }));
}

export type SearchResult =
  | { kind: 'lesson'; id: string; slug: string; title: string; summary: string }
  | { kind: 'entity'; id: string; slug: string; title: string; summary: string; entityType: EntityType };

/** Permission-aware search: row-level security filters both sources before ranking. */
export async function search(db: Db, workspaceId: string, query: string, limit: number): Promise<SearchResult[]> {
  const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const { rows } = await db.query<{
    kind: 'lesson' | 'entity';
    id: string;
    slug: string;
    title: string;
    summary: string;
    entity_type: EntityType | null;
  }>(
    `with q as (select websearch_to_tsquery('english', $2) as tsq)
     select kind, id, slug, title, summary, entity_type
     from (
       select 'lesson' as kind, l.id, l.slug, l.title, l.summary, null::public.entity_type as entity_type,
              ts_rank(l.search, q.tsq) + case when l.title ilike $3 then 1 else 0 end as score
       from public.lessons l, q
       where l.workspace_id = $1 and (l.search @@ q.tsq or l.title ilike $3)
       union all
       select 'entity', e.id, e.slug, e.title, e.summary, e.type,
              ts_rank(e.search, q.tsq) + case when e.title ilike $3 then 1 else 0 end
       from public.entities e, q
       where e.workspace_id = $1 and (e.search @@ q.tsq or e.title ilike $3)
     ) hits
     order by score desc, title
     limit $4`,
    [workspaceId, query, pattern, limit],
  );
  return rows.map((row) =>
    row.kind === 'lesson'
      ? { kind: 'lesson', id: row.id, slug: row.slug, title: row.title, summary: row.summary }
      : { kind: 'entity', id: row.id, slug: row.slug, title: row.title, summary: row.summary, entityType: row.entity_type ?? 'concept' },
  );
}
