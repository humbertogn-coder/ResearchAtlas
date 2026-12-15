import 'server-only';
import {
  lessonBodySchema,
  type AccessLevel,
  type LessonBody,
  type LessonLevel,
  type ProgressStatus,
  type ReferenceCheckState,
  type ReviewStatus,
} from '@research-atlas/domain';
import type { Db } from '../db';

export interface LessonSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: LessonLevel;
  estimatedMinutes: number;
  access: AccessLevel;
  reviewStatus: ReviewStatus;
  /** Set only while the lesson is in the reviewed state. */
  reviewedAt: string | null;
  reviewedByName: string | null;
  reviewedVersion: number | null;
  isDemo: boolean;
  hasWidget: boolean;
  concept: { id: string; title: string };
  progress: ProgressStatus;
}

export interface LessonProgress {
  lessonId: string;
  status: ProgressStatus;
  lessonVersion: number | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface LessonPrerequisite {
  concept: { id: string; title: string };
  rationale: string;
  lessons: { id: string; slug: string; title: string; progress: ProgressStatus }[];
}

export interface LessonDetail extends LessonSummary {
  widgetKey: string | null;
  version: number;
  contentLicense: string;
  body: LessonBody;
  publishedAt: string;
  progressDetail: LessonProgress;
  prerequisites: LessonPrerequisite[];
  /** Current check of each citation, keyed by reference id. Unchecked citations have no entry. */
  referenceChecks: Record<string, ReferenceCheckState>;
}

interface SummaryRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: LessonLevel;
  estimated_minutes: number;
  access: AccessLevel;
  review_status: ReviewStatus;
  is_demo: boolean;
  widget_key: string | null;
  concept_id: string;
  concept_title: string;
  progress: ProgressStatus | null;
  reviewed_at: Date | null;
  reviewed_by_name: string | null;
  reviewed_version: number | null;
}

// `auth.uid()` keeps the progress join tied to the caller even if a broader
// policy were ever added to lesson_progress.
const SUMMARY_SELECT = `
  select l.id, l.slug, l.title, l.summary, l.level, l.estimated_minutes, l.access, l.review_status,
         l.is_demo, l.widget_key, l.concept_id, c.title as concept_title, p.status as progress,
         l.reviewed_at, rp.display_name as reviewed_by_name, l.reviewed_version
  from public.lessons l
  join public.entities c on c.id = l.concept_id
  left join public.profiles rp on rp.id = l.reviewed_by
  left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = auth.uid()`;

function toSummary(row: SummaryRow): LessonSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    level: row.level,
    estimatedMinutes: row.estimated_minutes,
    access: row.access,
    reviewStatus: row.review_status,
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    reviewedByName: row.reviewed_by_name,
    reviewedVersion: row.reviewed_version,
    isDemo: row.is_demo,
    hasWidget: row.widget_key !== null,
    concept: { id: row.concept_id, title: row.concept_title },
    progress: row.progress ?? 'not_started',
  };
}

export async function listLessons(db: Db, workspaceId: string): Promise<LessonSummary[]> {
  const { rows } = await db.query<SummaryRow>(`${SUMMARY_SELECT} where l.workspace_id = $1 order by l.title limit 200`, [
    workspaceId,
  ]);
  return rows.map(toSummary);
}

export async function getLesson(
  db: Db,
  workspaceId: string,
  by: { id: string } | { slug: string },
): Promise<LessonDetail | null> {
  const [column, value] = 'id' in by ? ['l.id', by.id] : ['l.slug', by.slug];
  const { rows } = await db.query<
    SummaryRow & {
      current_version: number;
      body: unknown;
      content_license: string;
      published_at: Date;
      lesson_version: number | null;
      started_at: Date | null;
      completed_at: Date | null;
      progress_updated_at: Date | null;
    }
  >(
    `select s.*, l2.current_version, v.body, v.content_license, v.created_at as published_at,
            p2.lesson_version, p2.started_at, p2.completed_at, p2.updated_at as progress_updated_at
     from (${SUMMARY_SELECT} where l.workspace_id = $1 and ${column} = $2) s
     join public.lessons l2 on l2.id = s.id
     join public.lesson_versions v on v.lesson_id = s.id and v.version = l2.current_version
     left join public.lesson_progress p2 on p2.lesson_id = s.id and p2.user_id = auth.uid()`,
    [workspaceId, value],
  );
  const row = rows[0];
  if (!row) return null;

  // Stored content is validated on the way out as well as on the way in.
  const body = lessonBodySchema.parse(row.body);
  const prerequisites = await listPrerequisites(db, workspaceId, row.concept_id);
  const referenceChecks = await getReferenceChecks(db, workspaceId, row.id, row.current_version);

  return {
    ...toSummary(row),
    widgetKey: row.widget_key,
    version: row.current_version,
    contentLicense: row.content_license,
    body,
    publishedAt: row.published_at.toISOString(),
    progressDetail: {
      lessonId: row.id,
      status: row.progress ?? 'not_started',
      lessonVersion: row.lesson_version,
      startedAt: row.started_at?.toISOString() ?? null,
      completedAt: row.completed_at?.toISOString() ?? null,
      updatedAt: row.progress_updated_at?.toISOString() ?? null,
    },
    prerequisites,
    referenceChecks,
  };
}

/** Current citation checks of one lesson version. The checker's name is null for guests. */
export async function getReferenceChecks(
  db: Db,
  workspaceId: string,
  lessonId: string,
  version: number,
): Promise<Record<string, ReferenceCheckState>> {
  const { rows } = await db.query<{
    reference_id: string;
    outcome: 'confirmed' | 'problem';
    note: string;
    created_at: Date;
    checker_name: string | null;
    self_check: boolean;
  }>(
    `select s.reference_id, s.outcome, s.note, s.created_at, p.display_name as checker_name, s.self_check
     from public.reference_check_state s
     left join public.profiles p on p.id = s.checker_id
     where s.workspace_id = $1 and s.lesson_id = $2 and s.lesson_version = $3`,
    [workspaceId, lessonId, version],
  );
  return Object.fromEntries(
    rows.map((row) => [
      row.reference_id,
      {
        status: row.outcome,
        note: row.note,
        checkedAt: row.created_at.toISOString(),
        checkedByName: row.checker_name,
        selfCheck: row.self_check,
      },
    ]),
  );
}

async function listPrerequisites(db: Db, workspaceId: string, conceptId: string): Promise<LessonPrerequisite[]> {
  const { rows } = await db.query<{
    concept_id: string;
    concept_title: string;
    rationale: string;
    lesson_id: string | null;
    lesson_slug: string | null;
    lesson_title: string | null;
    progress: ProgressStatus | null;
  }>(
    `select c.id as concept_id, c.title as concept_title, r.rationale,
            l.id as lesson_id, l.slug as lesson_slug, l.title as lesson_title, p.status as progress
     from public.relationships r
     join public.entities c on c.id = r.target_id
     left join public.lessons l on l.concept_id = c.id and l.workspace_id = r.workspace_id
     left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = auth.uid()
     where r.workspace_id = $1 and r.source_id = $2 and r.type = 'requires'
     order by c.title, l.title`,
    [workspaceId, conceptId],
  );
  const byConcept = new Map<string, LessonPrerequisite>();
  for (const row of rows) {
    const entry = byConcept.get(row.concept_id) ?? {
      concept: { id: row.concept_id, title: row.concept_title },
      rationale: row.rationale,
      lessons: [],
    };
    if (row.lesson_id && row.lesson_slug && row.lesson_title) {
      entry.lessons.push({
        id: row.lesson_id,
        slug: row.lesson_slug,
        title: row.lesson_title,
        progress: row.progress ?? 'not_started',
      });
    }
    byConcept.set(row.concept_id, entry);
  }
  return [...byConcept.values()];
}

export async function getProgress(db: Db, workspaceId: string, lessonId: string): Promise<LessonProgress | null> {
  const { rows } = await db.query<{
    id: string;
    status: ProgressStatus | null;
    lesson_version: number | null;
    started_at: Date | null;
    completed_at: Date | null;
    updated_at: Date | null;
  }>(
    `select l.id, p.status, p.lesson_version, p.started_at, p.completed_at, p.updated_at
     from public.lessons l
     left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = auth.uid()
     where l.workspace_id = $1 and l.id = $2`,
    [workspaceId, lessonId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    lessonId: row.id,
    status: row.status ?? 'not_started',
    lessonVersion: row.lesson_version,
    startedAt: row.started_at?.toISOString() ?? null,
    completedAt: row.completed_at?.toISOString() ?? null,
    updatedAt: row.updated_at?.toISOString() ?? null,
  };
}

/**
 * Record the caller's own progress on a lesson. Returns null when the lesson
 * does not exist in this workspace or is not visible to the caller.
 */
export async function setProgress(
  db: Db,
  workspaceId: string,
  lessonId: string,
  status: ProgressStatus,
): Promise<LessonProgress | null> {
  const lesson = await db.query<{ current_version: number }>(
    'select current_version from public.lessons where workspace_id = $1 and id = $2',
    [workspaceId, lessonId],
  );
  const version = lesson.rows[0]?.current_version;
  if (version === undefined) return null;

  await db.query(
    `insert into public.lesson_progress as p
       (lesson_id, workspace_id, user_id, status, lesson_version, started_at, completed_at)
     values (
       $1, $2, auth.uid(), $3::public.progress_status, $4,
       case when $3::public.progress_status = 'not_started' then null else now() end,
       case when $3::public.progress_status = 'completed' then now() else null end
     )
     on conflict (lesson_id, user_id) do update set
       status = excluded.status,
       lesson_version = excluded.lesson_version,
       started_at = case when excluded.status = 'not_started' then null else coalesce(p.started_at, now()) end,
       completed_at = case when excluded.status = 'completed' then coalesce(p.completed_at, now()) else null end`,
    [lessonId, workspaceId, status, version],
  );
  return getProgress(db, workspaceId, lessonId);
}

export interface LearningPath {
  id: string;
  slug: string;
  title: string;
  description: string;
  reviewStatus: ReviewStatus;
  isDemo: boolean;
  access: AccessLevel;
  /** Names the state an edit was based on (optimistic concurrency). */
  version: number;
  steps: { position: number; note: string; lesson: Pick<LessonSummary, 'id' | 'slug' | 'title' | 'estimatedMinutes' | 'progress'> }[];
}

export async function listPaths(db: Db, workspaceId: string): Promise<LearningPath[]> {
  const { rows } = await db.query<{
    id: string;
    slug: string;
    title: string;
    description: string;
    review_status: ReviewStatus;
    is_demo: boolean;
    access: AccessLevel;
    version: number;
    position: number | null;
    note: string | null;
    lesson_id: string | null;
    lesson_slug: string | null;
    lesson_title: string | null;
    estimated_minutes: number | null;
    progress: ProgressStatus | null;
  }>(
    `select lp.id, lp.slug, lp.title, lp.description, lp.review_status, lp.is_demo, lp.access, lp.version,
            s.position, s.note, l.id as lesson_id, l.slug as lesson_slug, l.title as lesson_title,
            l.estimated_minutes, p.status as progress
     from public.learning_paths lp
     left join public.path_steps s on s.path_id = lp.id
     left join public.lessons l on l.id = s.lesson_id
     left join public.lesson_progress p on p.lesson_id = l.id and p.user_id = auth.uid()
     where lp.workspace_id = $1
     order by lp.title, s.position
     limit 500`,
    [workspaceId],
  );
  const paths = new Map<string, LearningPath>();
  for (const row of rows) {
    const path = paths.get(row.id) ?? {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      reviewStatus: row.review_status,
      isDemo: row.is_demo,
      access: row.access,
      version: row.version,
      steps: [],
    };
    if (row.lesson_id && row.lesson_slug && row.lesson_title && row.position !== null) {
      path.steps.push({
        position: row.position,
        note: row.note ?? '',
        lesson: {
          id: row.lesson_id,
          slug: row.lesson_slug,
          title: row.lesson_title,
          estimatedMinutes: row.estimated_minutes ?? 0,
          progress: row.progress ?? 'not_started',
        },
      });
    }
    paths.set(row.id, path);
  }
  return [...paths.values()];
}
