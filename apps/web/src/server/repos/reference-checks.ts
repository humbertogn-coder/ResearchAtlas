import 'server-only';
import type { ReferenceCheckInput, ReferenceCheckOutcome } from '@research-atlas/domain';
import type { Db } from '../db';

export interface ReferenceCheckHistoryEntry {
  id: string;
  referenceId: string;
  lessonVersion: number;
  outcome: ReferenceCheckOutcome;
  note: string;
  checkerName: string | null;
  selfCheck: boolean;
  createdAt: string;
}

/** Every recorded check of a lesson's citations, newest first. Null when the lesson is not visible. */
export async function listReferenceCheckHistory(
  db: Db,
  workspaceId: string,
  lessonId: string,
): Promise<ReferenceCheckHistoryEntry[] | null> {
  const lesson = await db.query('select 1 from public.lessons where workspace_id = $1 and id = $2', [workspaceId, lessonId]);
  if (lesson.rowCount !== 1) return null;
  const { rows } = await db.query<{
    id: string;
    reference_id: string;
    lesson_version: number;
    outcome: ReferenceCheckOutcome;
    note: string;
    checker_name: string | null;
    self_check: boolean;
    created_at: Date;
  }>(
    `select c.id, c.reference_id, c.lesson_version, c.outcome, c.note, p.display_name as checker_name,
            c.self_check, c.created_at
     from public.reference_checks c
     left join public.profiles p on p.id = c.checker_id
     where c.workspace_id = $1 and c.lesson_id = $2
     order by c.id desc
     limit 200`,
    [workspaceId, lessonId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    referenceId: row.reference_id,
    lessonVersion: row.lesson_version,
    outcome: row.outcome,
    note: row.note,
    checkerName: row.checker_name,
    selfCheck: row.self_check,
    createdAt: row.created_at.toISOString(),
  }));
}

export type ReferenceCheckResult =
  | { ok: true; id: string; outcome: ReferenceCheckOutcome; lessonVersion: number; createdAt: string }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'conflict' | 'bad_request'; message: string };

/**
 * Record a citation check through app.check_reference(), the only write path.
 * The database decides; this function only translates its answer.
 */
export async function recordReferenceCheck(
  db: Db,
  workspaceId: string,
  lessonId: string,
  input: ReferenceCheckInput,
): Promise<ReferenceCheckResult> {
  // Scope to the active workspace, like every other request.
  const lesson = await db.query('select 1 from public.lessons where workspace_id = $1 and id = $2', [workspaceId, lessonId]);
  if (lesson.rowCount !== 1) return { ok: false, reason: 'not_found', message: 'Lesson not found.' };

  await db.query('savepoint reference_check');
  try {
    const { rows } = await db.query<{ id: string; outcome: ReferenceCheckOutcome; lesson_version: number; created_at: Date }>(
      `select id, outcome, lesson_version, created_at
       from app.check_reference($1, $2, $3::public.reference_check_outcome, $4)`,
      [lessonId, input.referenceId, input.outcome, input.note],
    );
    const row = rows[0]!;
    return { ok: true, id: String(row.id), outcome: row.outcome, lessonVersion: row.lesson_version, createdAt: row.created_at.toISOString() };
  } catch (error) {
    await db.query('rollback to savepoint reference_check');
    switch ((error as { code?: string }).code) {
      case 'P0002':
        return { ok: false, reason: 'not_found', message: 'That citation is not part of the current version of this lesson.' };
      case '42501':
        return { ok: false, reason: 'forbidden', message: 'Only reviewers of this workspace can check citations.' };
      case 'RA409':
        return { ok: false, reason: 'conflict', message: 'The citation is already in that state. Reload the page to see it.' };
      case '22023':
        return { ok: false, reason: 'bad_request', message: 'Describe the problem with the citation.' };
      default:
        throw error;
    }
  }
}
