import { isFullMember } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, route } from '@/server/http';
import { listMembers } from '@/server/repos/members';

/** Members of the active workspace with their review and curation rights. Full members only. */
export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  if (!isFullMember(workspace.role)) {
    throw new ApiError('forbidden', 'The member list is visible to members of the workspace, not to guests.');
  }
  const members = await asUser(context.user.id, (db) => listMembers(db, workspace.workspaceId), { readOnly: true });
  return json({ members });
});
