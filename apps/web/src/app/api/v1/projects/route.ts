import { asUser } from '@/server/db';
import { json, requireApiWorkspace, route } from '@/server/http';
import { listProjects } from '@/server/repos/workspace';

export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  const projects = await asUser(context.user.id, (db) => listProjects(db, workspace.workspaceId), { readOnly: true });
  return json({ projects });
});
