import { asUser } from '@/server/db';
import { ApiError, json, requireApiWorkspace, route } from '@/server/http';
import { getReviewSummary, listReviewQueue } from '@/server/repos/reviews';

/** The reviewer's work list for the active workspace. */
export const GET = route(async () => {
  const { context, workspace } = await requireApiWorkspace();
  if (!workspace.canReview) throw new ApiError('forbidden', 'Only reviewers of this workspace can open the review queue.');
  const result = await asUser(
    context.user.id,
    async (db) => ({
      summary: await getReviewSummary(db, workspace.workspaceId),
      queue: await listReviewQueue(db, workspace.workspaceId),
    }),
    { readOnly: true },
  );
  return json(result);
});
