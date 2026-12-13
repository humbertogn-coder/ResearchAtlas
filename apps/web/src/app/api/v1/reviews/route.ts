import { reviewHistoryQuerySchema, reviewInputSchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { ApiError, json, parseBody, parseQuery, requireApiWorkspace, route } from '@/server/http';
import { isReviewTargetVisible, listReviewHistory, recordReview } from '@/server/repos/reviews';

/** Review history of one record. Visible to full members who can read the record. */
export const GET = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const { targetType, targetId } = parseQuery(request, reviewHistoryQuerySchema);
  const history = await asUser(
    context.user.id,
    async (db) =>
      (await isReviewTargetVisible(db, workspace.workspaceId, targetType, targetId))
        ? listReviewHistory(db, workspace.workspaceId, targetType, targetId)
        : null,
    { readOnly: true },
  );
  if (!history) throw new ApiError('not_found', 'Record not found.');
  return json({ history });
});

/** Record a review decision. The database checks that the caller is a reviewer. */
export const POST = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const input = await parseBody(request, reviewInputSchema);
  const outcome = await asUser(context.user.id, (db) => recordReview(db, workspace.workspaceId, input));
  if (!outcome.ok) throw new ApiError(outcome.reason, outcome.message);
  return json({
    review: {
      id: outcome.decisionId,
      targetType: input.targetType,
      targetId: input.targetId,
      decision: input.decision,
      resultingStatus: outcome.resultingStatus,
      createdAt: outcome.createdAt,
    },
  });
});
