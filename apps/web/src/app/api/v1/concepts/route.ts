import { conceptInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, route } from '@/server/http';
import { createConcept } from '@/server/repos/authoring';

/** Create a draft concept in the active workspace. The database checks that the caller is a curator. */
export const POST = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const input = await parseBody(request, conceptInputSchema);
  const result = await asUser(context.user.id, (db) => createConcept(db, workspace.workspaceId, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ concept: { id: result.id, slug: result.slug, version: result.version } }, 201);
});
