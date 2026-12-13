import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { listLessonVersions } from '@/server/repos/lesson-authoring';

/** Published versions of a lesson, newest first. */
export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const versions = await asUser(context.user.id, (db) => listLessonVersions(db, workspace.workspaceId, id), { readOnly: true });
  if (!versions) throw new ApiError('not_found', 'Lesson not found.');
  return json({ versions });
});
