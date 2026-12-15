import { learningPathInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, route } from '@/server/http';
import { createLearningPath } from '@/server/repos/learning-paths';
import { listPaths } from '@/server/repos/lessons';

export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  const paths = await asUser(context.user.id, (db) => listPaths(db, workspace.workspaceId), { readOnly: true });
  return json({ paths });
});

/** Create a draft learning path in the active workspace. */
export const POST = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const input = await parseBody(request, learningPathInputSchema);
  const result = await asUser(context.user.id, (db) => createLearningPath(db, workspace.workspaceId, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ path: { id: result.id, slug: result.slug, version: result.version } }, 201);
});
