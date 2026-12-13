import { selectWorkspaceInputSchema } from '@research-atlas/domain';
import { rememberWorkspace } from '@/server/auth/session';
import { ApiError, json, parseBody, requireApiContext, route } from '@/server/http';

export const POST = route(async (request) => {
  const context = await requireApiContext();
  const { workspaceId } = await parseBody(request, selectWorkspaceInputSchema);
  // Memberships come from the database under the caller's own identity. A
  // workspace the caller does not belong to is indistinguishable from one that
  // does not exist.
  const membership = context.memberships.find((m) => m.workspaceId === workspaceId);
  if (!membership) throw new ApiError('not_found', 'Workspace not found.');
  await rememberWorkspace(membership.workspaceId);
  return json({ activeWorkspace: membership });
});
