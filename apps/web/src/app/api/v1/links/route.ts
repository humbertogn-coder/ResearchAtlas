import { linkInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, route } from '@/server/http';
import { createLink } from '@/server/repos/authoring';

/** Create a draft link between two concepts of the active workspace. */
export const POST = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const input = await parseBody(request, linkInputSchema);
  const result = await asUser(context.user.id, (db) => createLink(db, workspace.workspaceId, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ link: { id: result.id } }, 201);
});
