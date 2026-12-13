import { searchQuerySchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { json, parseQuery, requireApiWorkspace, route } from '@/server/http';
import { search } from '@/server/repos/workspace';

export const GET = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const { q, limit } = parseQuery(request, searchQuerySchema);
  const results = await asUser(context.user.id, (db) => search(db, workspace.workspaceId, q, limit), { readOnly: true });
  return json({ query: q, results });
});
