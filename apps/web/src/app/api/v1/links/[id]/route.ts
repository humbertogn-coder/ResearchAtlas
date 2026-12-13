import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { deleteLink } from '@/server/repos/authoring';

export const DELETE = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const result = await asUser(context.user.id, (db) => deleteLink(db, workspace.workspaceId, id));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ deleted: true });
});
