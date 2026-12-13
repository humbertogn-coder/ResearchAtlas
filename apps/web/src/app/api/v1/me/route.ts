import { json, requireApiContext, route } from '@/server/http';

export const GET = route(async () => {
  const context = await requireApiContext();
  return json({
    user: { id: context.user.id, email: context.user.email, displayName: context.user.displayName },
    activeWorkspace: context.active,
  });
});
