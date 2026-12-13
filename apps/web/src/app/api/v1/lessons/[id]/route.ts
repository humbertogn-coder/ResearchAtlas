import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { getLesson } from '@/server/repos/lessons';

export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const lesson = await asUser(context.user.id, (db) => getLesson(db, workspace.workspaceId, { id }), { readOnly: true });
  if (!lesson) throw new ApiError('not_found', 'Lesson not found.');
  return json({ lesson });
});
