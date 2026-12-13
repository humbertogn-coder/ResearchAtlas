import { conceptUpdateSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { deleteConcept, getConcept, updateConcept } from '@/server/repos/authoring';

type Params = { id: string };

export const GET = route<Params>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const concept = await asUser(context.user.id, (db) => getConcept(db, workspace.workspaceId, id), { readOnly: true });
  if (!concept) throw new ApiError('not_found', 'Concept not found.');
  return json({ concept });
});

/** Save a new version. `expectedVersion` must be the version the edit was based on. */
export const PUT = route<Params>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const input = await parseBody(request, conceptUpdateSchema);
  const result = await asUser(context.user.id, (db) => updateConcept(db, workspace.workspaceId, id, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ concept: { id: result.id, version: result.version, reviewStatus: result.reviewStatus } });
});

export const DELETE = route<Params>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const result = await asUser(context.user.id, (db) => deleteConcept(db, workspace.workspaceId, id));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ deleted: true });
});
