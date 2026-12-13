import 'server-only';
import {
  GRAPH_MAX_NODES,
  type AccessLevel,
  type EntityType,
  type GraphEdge,
  type GraphNeighborhood,
  type GraphNode,
  type RelationType,
  type ReviewStatus,
} from '@research-atlas/domain';
import type { Db } from '../db';

/** Entity types shown in the Learn map. */
export const LEARN_ENTITY_TYPES: EntityType[] = ['concept', 'method', 'software', 'material'];

interface NodeRow {
  id: string;
  slug: string;
  type: EntityType;
  title: string;
  summary: string;
  tags: string[];
  access: AccessLevel;
  review_status: ReviewStatus;
  is_demo: boolean;
  reviewed_at: Date | null;
  reviewed_by_name: string | null;
  distance: number | null;
}

/**
 * Bounded neighborhood of the knowledge graph.
 *
 * With a focus: every node within `depth` hops (edges followed in both
 * directions). Without a focus: all nodes of the requested types. Either way
 * at most GRAPH_MAX_NODES nodes are returned and `truncated` says if more exist.
 * Returns null when the focus does not exist or is not visible to the caller.
 */
export async function getNeighborhood(
  db: Db,
  workspaceId: string,
  options: { focus?: string; depth: number; types?: EntityType[] },
): Promise<GraphNeighborhood | null> {
  const types = options.types?.length ? options.types : LEARN_ENTITY_TYPES;
  let rows: NodeRow[];

  if (options.focus) {
    const result = await db.query<NodeRow>(
      `with recursive walk (id, distance) as (
         select e.id, 0 from public.entities e where e.id = $2 and e.workspace_id = $1
         union
         select case when r.source_id = w.id then r.target_id else r.source_id end, w.distance + 1
         from walk w
         join public.relationships r
           on r.workspace_id = $1 and (r.source_id = w.id or r.target_id = w.id)
         where w.distance < $3
       ),
       nearest as (select id, min(distance) as distance from walk group by id)
       select e.id, e.slug, e.type, e.title, e.summary, e.tags, e.access, e.review_status, e.is_demo,
              e.reviewed_at, rp.display_name as reviewed_by_name, n.distance
       from nearest n
       join public.entities e on e.id = n.id and e.workspace_id = $1
       left join public.profiles rp on rp.id = e.reviewed_by
       where n.distance = 0 or e.type = any($4::public.entity_type[])
       order by n.distance, e.title
       limit $5`,
      [workspaceId, options.focus, options.depth, types, GRAPH_MAX_NODES + 1],
    );
    rows = result.rows;
    if (!rows.some((row) => row.id === options.focus)) return null;
  } else {
    const result = await db.query<NodeRow>(
      `select e.id, e.slug, e.type, e.title, e.summary, e.tags, e.access, e.review_status, e.is_demo,
              e.reviewed_at, rp.display_name as reviewed_by_name, null::int as distance
       from public.entities e
       left join public.profiles rp on rp.id = e.reviewed_by
       where e.workspace_id = $1 and e.type = any($2::public.entity_type[])
       order by e.title
       limit $3`,
      [workspaceId, types, GRAPH_MAX_NODES + 1],
    );
    rows = result.rows;
  }

  const truncated = rows.length > GRAPH_MAX_NODES;
  const kept = rows.slice(0, GRAPH_MAX_NODES);
  const ids = kept.map((row) => row.id);

  // One connection per transaction: queries run one after another.
  const edges = await db.query<{ id: string; source_id: string; target_id: string; type: RelationType; rationale: string; review_status: ReviewStatus }>(
    `select id, source_id, target_id, type, rationale, review_status
     from public.relationships
     where workspace_id = $1 and source_id = any($2::uuid[]) and target_id = any($2::uuid[])
     order by type, id`,
    [workspaceId, ids],
  );
  const lessons = await db.query<{ id: string; slug: string; title: string; concept_id: string }>(
    `select id, slug, title, concept_id
     from public.lessons
     where workspace_id = $1 and concept_id = any($2::uuid[])
     order by title`,
    [workspaceId, ids],
  );

  const lessonsByConcept = new Map<string, GraphNode['lessons']>();
  for (const lesson of lessons.rows) {
    const list = lessonsByConcept.get(lesson.concept_id) ?? [];
    list.push({ id: lesson.id, slug: lesson.slug, title: lesson.title });
    lessonsByConcept.set(lesson.concept_id, list);
  }

  const nodes: GraphNode[] = kept.map((row) => ({
    id: row.id,
    slug: row.slug,
    type: row.type,
    title: row.title,
    summary: row.summary,
    tags: row.tags,
    access: row.access,
    reviewStatus: row.review_status,
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    reviewedByName: row.reviewed_by_name,
    isDemo: row.is_demo,
    distance: row.distance,
    lessons: lessonsByConcept.get(row.id) ?? [],
  }));

  const graphEdges: GraphEdge[] = edges.rows.map((row) => ({
    id: row.id,
    source: row.source_id,
    target: row.target_id,
    type: row.type,
    rationale: row.rationale,
    reviewStatus: row.review_status,
  }));

  return { focus: options.focus ?? null, depth: options.depth, nodes, edges: graphEdges, truncated };
}
