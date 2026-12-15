import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { getPublication } from '@/server/repos/publications';

export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const publication = await asUser(context.user.id, (db) => getPublication(db, workspace.workspaceId, id), { readOnly: true });
  if (!publication) throw new ApiError('not_found', 'Not found.');
  return json({ publication });
});
