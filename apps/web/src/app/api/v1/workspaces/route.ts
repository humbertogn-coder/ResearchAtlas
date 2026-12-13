import { json, requireApiContext, route } from '@/server/http';

export const GET = route(async () => {
  const context = await requireApiContext();
  return json({ workspaces: context.memberships, activeWorkspaceId: context.active?.workspaceId ?? null });
});
