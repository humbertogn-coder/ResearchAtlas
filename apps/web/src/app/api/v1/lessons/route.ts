import { lessonInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, route } from '@/server/http';
import { createLesson } from '@/server/repos/lesson-authoring';
import { listLessons } from '@/server/repos/lessons';

export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  const lessons = await asUser(context.user.id, (db) => listLessons(db, workspace.workspaceId), { readOnly: true });
  return json({ lessons });
});

/** Create a draft lesson for a concept of the active workspace. The database checks that the caller is a curator. */
export const POST = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const input = await parseBody(request, lessonInputSchema);
  const result = await asUser(context.user.id, (db) => createLesson(db, workspace.workspaceId, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({ lesson: { id: result.id, slug: result.slug, version: result.version } }, 201);
});
