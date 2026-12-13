import { asUser } from '@/server/db';
import { json, requireApiWorkspace, route } from '@/server/http';
import { listLessons } from '@/server/repos/lessons';

export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  const lessons = await asUser(context.user.id, (db) => listLessons(db, workspace.workspaceId), { readOnly: true });
  return json({ lessons });
});
