import { lessonUpdateSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { deleteLesson, publishLessonVersion } from '@/server/repos/lesson-authoring';
import { getLesson } from '@/server/repos/lessons';

export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const lesson = await asUser(context.user.id, (db) => getLesson(db, workspace.workspaceId, { id }), { readOnly: true });
  if (!lesson) throw new ApiError('not_found', 'Lesson not found.');
  return json({ lesson });
});

/** Publish the next version of a lesson. `expectedVersion` must be the version the edit was based on. */
export const PUT = route<{ id: string }>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const input = await parseBody(request, lessonUpdateSchema);
  const result = await asUser(context.user.id, (db) => publishLessonVersion(db, workspace.workspaceId, id, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ lesson: { id: result.id, slug: result.slug, version: result.version, reviewStatus: result.reviewStatus } });
});

export const DELETE = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const result = await asUser(context.user.id, (db) => deleteLesson(db, workspace.workspaceId, id));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ deleted: true });
});
