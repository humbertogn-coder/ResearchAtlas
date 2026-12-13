import { progressInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { getProgress, setProgress } from '@/server/repos/lessons';

export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const progress = await asUser(context.user.id, (db) => getProgress(db, workspace.workspaceId, id), { readOnly: true });
  if (!progress) throw new ApiError('not_found', 'Lesson not found.');
  return json({ progress });
});

export const PUT = route<{ id: string }>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const { status } = await parseBody(request, progressInputSchema);
  const progress = await asUser(context.user.id, (db) => setProgress(db, workspace.workspaceId, id, status));
  if (!progress) throw new ApiError('not_found', 'Lesson not found.');
  return json({ progress });
});
