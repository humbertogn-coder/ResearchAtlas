import { referenceCheckInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, requireApiWorkspace, requireUuid, route } from '@/server/http';
import { listReferenceCheckHistory, recordReferenceCheck } from '@/server/repos/reference-checks';

/** History of citation checks for a lesson. Readable by whoever can read the lesson. */
export const GET = route<{ id: string }>(async (_request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const history = await asUser(context.user.id, (db) => listReferenceCheckHistory(db, workspace.workspaceId, id), {
    readOnly: true,
  });
  if (!history) throw new ApiError('not_found', 'Lesson not found.');
  return json({ history });
});

/** Record a check of one citation. The database verifies that the caller is a reviewer. */
export const POST = route<{ id: string }>(async (request, { params }) => {
  const { context, workspace } = await requireApiWorkspace();
  const id = requireUuid((await params).id);
  const input = await parseBody(request, referenceCheckInputSchema);
  const result = await asUser(context.user.id, (db) => recordReferenceCheck(db, workspace.workspaceId, id, input));
  if (!result.ok) throw new ApiError(result.reason, result.message);
  return json({
    check: {
      id: result.id,
      lessonId: id,
      lessonVersion: result.lessonVersion,
      referenceId: input.referenceId,
      outcome: result.outcome,
      createdAt: result.createdAt,
    },
  });
});
