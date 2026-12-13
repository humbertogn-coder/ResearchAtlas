import { asUser } from '@/server/db';
import { json, requireApiWorkspace, route } from '@/server/http';
import { listPaths } from '@/server/repos/lessons';

export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  const paths = await asUser(context.user.id, (db) => listPaths(db, workspace.workspaceId), { readOnly: true });
  return json({ paths });
});
