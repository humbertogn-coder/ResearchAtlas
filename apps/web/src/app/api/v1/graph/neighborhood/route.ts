import { neighborhoodQuerySchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseQuery, requireApiWorkspace, route } from '@/server/http';
import { getNeighborhood } from '@/server/repos/graph';

export const GET = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const query = parseQuery(request, neighborhoodQuerySchema);
  const graph = await asUser(context.user.id, (db) => getNeighborhood(db, workspace.workspaceId, query), {
    readOnly: true,
  });
  if (!graph) throw new ApiError('not_found', 'Concept not found.');
  return json(graph);
});
