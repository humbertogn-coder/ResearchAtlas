import 'server-only';
import type { LearningPathInput, LearningPathUpdate } from '@research-atlas/domain';
import type { Db } from '../db';
import { attempt, type AuthoringFailure } from './authoring';

const NOT_FOUND: AuthoringFailure = { ok: false, reason: 'not_found', message: 'Not found.' };
const inWorkspace = async (db: Db, workspaceId: string, id: string) =>
  (await db.query('select 1 from public.learning_paths where workspace_id = $1 and id = $2', [workspaceId, id])).rowCount === 1;

type Saved = { id: string; slug: string; version: number };

/** Create a draft learning path through app.create_learning_path, which is the authority. */
export async function createLearningPath(db: Db, workspaceId: string, input: LearningPathInput) {
  const result = await attempt(db, async () => {
    const { rows } = await db.query<Saved>(
      'select id, slug, version from app.create_learning_path($1, $2, $3, $4::public.access_level, $5::jsonb)',
      [workspaceId, input.title, input.description, input.access, JSON.stringify(input.steps)],
    );
    return rows[0]!;
  });
  return result.ok ? ({ ok: true, ...result.value } as const) : result;
}

/** Replace the fields and the steps of a path of the active workspace. */
export async function updateLearningPath(db: Db, workspaceId: string, id: string, input: LearningPathUpdate) {
  if (!(await inWorkspace(db, workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, async () => {
    const { rows } = await db.query<Saved>(
      'select id, slug, version from app.update_learning_path($1, $2, $3, $4, $5::public.access_level, $6::jsonb)',
      [id, input.expectedVersion, input.title, input.description, input.access, JSON.stringify(input.steps)],
    );
    return rows[0]!;
  });
  return result.ok ? ({ ok: true, ...result.value } as const) : result;
}

export async function deleteLearningPath(db: Db, workspaceId: string, id: string) {
  if (!(await inWorkspace(db, workspaceId, id))) return NOT_FOUND;
  const result = await attempt(db, async () => {
    await db.query('select app.delete_learning_path($1)', [id]);
    return true;
  });
  return result.ok ? ({ ok: true } as const) : result;
}
