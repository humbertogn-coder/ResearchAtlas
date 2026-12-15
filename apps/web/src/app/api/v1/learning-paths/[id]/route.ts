import { learningPathUpdateSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { deleteLearningPath, updateLearningPath } from '@/server/repos/learning-paths';

/** Replace the title, description, sharing and steps of a learning path. */
export const PUT = route<{ id: string }>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const input = await parseBody(request, learningPathUpdateSchema);
  const result = await asUser(context.user.id, (db) => updateLearningPath(db, workspace.workspaceId, id, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ path: { id: result.id, slug: result.slug, version: result.version } });
});

/** Delete a learning path. Its lessons and learners' progress are kept. */
export const DELETE = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const result = await asUser(context.user.id, (db) => deleteLearningPath(db, workspace.workspaceId, id));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ deleted: true });
});
