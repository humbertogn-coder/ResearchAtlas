import 'server-only';
import type { LessonInput, LessonUpdate, ReviewStatus } from '@research-atlas/domain';
import type { Db } from '../db';
import { attempt, type AuthoringFailure } from './authoring';

const NOT_FOUND: AuthoringFailure = { ok: false, reason: 'not_found', message: 'Not found.' };

const lessonInWorkspace = async (db: Db, workspaceId: string, id: string) =>
  (await db.query('select 1 from public.lessons where workspace_id = $1 and id = $2', [workspaceId, id])).rowCount === 1;

/** Create a draft lesson through app.create_lesson(), the only write path. */
export async function createLesson(db: Db, workspaceId: string, input: LessonInput) {
  const result = await attempt(db, async () => {
    const { rows } = await db.query<{ id: string; slug: string; current_version: number }>(
      `select id, slug, current_version
       from app.create_lesson($1, $2, $3, $4, $5, $6, $7, $8::public.access_level, $9, $10::jsonb)`,
      [
        workspaceId,
        input.conceptId,
        input.title,
        input.summary,
        input.level,
        input.estimatedMinutes,
        input.widgetKey,
        input.access,
        input.license,
        JSON.stringify(input.body),
      ],
    );
    return rows[0]!;
  });
  return result.ok ? ({ ok: true, id: result.value.id, slug: result.value.slug, version: result.value.current_version } as const) : result;
}

/** Publish the next immutable version of a lesson through app.publish_lesson_version(). */
export async function publishLessonVersion(db: Db, workspaceId: string, id: string, input: LessonUpdate) {
  if (!(await lessonInWorkspace(db, workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, async () => {
    const { rows } = await db.query<{ id: string; slug: string; current_version: number; review_status: ReviewStatus }>(
      `select id, slug, current_version, review_status
       from app.publish_lesson_version($1, $2, $3, $4, $5, $6, $7, $8::public.access_level, $9, $10::jsonb, $11)`,
      [
        id,
        input.expectedVersion,
        input.title,
        input.summary,
        input.level,
        input.estimatedMinutes,
        input.widgetKey,
        input.access,
        input.license,
        JSON.stringify(input.body),
        input.changeNote,
      ],
    );
    return rows[0]!;
  });
  return result.ok
    ? ({ ok: true, id: result.value.id, slug: result.value.slug, version: result.value.current_version, reviewStatus: result.value.review_status } as const)
    : result;
}

export async function deleteLesson(db: Db, workspaceId: string, id: string) {
  if (!(await lessonInWorkspace(db, workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, () => db.query('select app.delete_lesson($1)', [id]));
  return result.ok ? ({ ok: true } as const) : result;
}

export interface LessonVersionEntry {
  version: number;
  changeNote: string;
  publishedByName: string | null;
  publishedAt: string;
}

/** Published versions of a lesson, newest first. Null when the lesson is not visible. */
export async function listLessonVersions(db: Db, workspaceId: string, id: string): Promise<LessonVersionEntry[] | null> {
  if (!(await lessonInWorkspace(db, workspaceId, id))) return null;
  const { rows } = await db.query<{ version: number; change_note: string; published_by_name: string | null; created_at: Date }>(
    `select v.version, v.change_note, p.display_name as published_by_name, v.created_at
     from public.lesson_versions v
     left join public.profiles p on p.id = v.created_by
     where v.workspace_id = $1 and v.lesson_id = $2
     order by v.version desc
     limit 100`,
    [workspaceId, id],
  );
  return rows.map((row) => ({
    version: row.version,
    changeNote: row.change_note,
    publishedByName: row.published_by_name,
    publishedAt: row.created_at.toISOString(),
  }));
}

/** A lesson that is a step of a learning path cannot be deleted. */
export async function isLessonInPath(db: Db, workspaceId: string, id: string): Promise<boolean> {
  return ((await db.query('select 1 from public.path_steps where workspace_id = $1 and lesson_id = $2 limit 1', [workspaceId, id])).rowCount ?? 0) > 0;
}
