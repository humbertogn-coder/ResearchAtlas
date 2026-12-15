import { memberRightsSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { setMemberRights } from '@/server/repos/members';

/** Designate a member of the active workspace as reviewer and/or curator, or take that back. */
export const PUT = route<{ id: string }>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const userId = requireUuid((await params).id);
  const rights = await parseBody(request, memberRightsSchema);
  const result = await asUser(context.user.id, (db) => setMemberRights(db, workspace.workspaceId, userId, rights));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ member: { userId, ...rights }, changed: result.changed });
});
