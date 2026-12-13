import type { Metadata } from 'next';
import Link from 'next/link';
import { ReviewControl } from '@/components/learn/review-control';
import { DemoNotice, EmptyState, ReviewNote } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getReviewSummary, listReviewQueue, type ReviewQueueItem } from '@/server/repos/reviews';

export const metadata: Metadata = { title: 'Review queue' };

export default async function ReviewQueuePage() {
  const context = await requireContext();
  const workspace = context.active;

  if (!workspace?.canReview) {
    return (
      <div className="max-w-2xl">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/learn" className="link">
            Learn
          </Link>{' '}
          / <span>Review queue</span>
        </nav>
        <h1 className="mt-3 text-2xl font-semibold">Review queue</h1>
        <div className="mt-6">
          <EmptyState title="Only reviewers can use this page">
            In this workspace, the principal investigator and members they designate review learning content. You can see
            the review status of every concept and lesson in Learn.
          </EmptyState>
        </div>
      </div>
    );
  }

  const { summary, queue } = await asUser(
    context.user.id,
    async (db) => ({
      summary: await getReviewSummary(db, workspace.workspaceId),
      queue: await listReviewQueue(db, workspace.workspaceId),
    }),
    { readOnly: true },
  );

  const groups: { id: string; title: string; hint: string; items: ReviewQueueItem[]; counts: { reviewed: number; total: number } }[] = [
    {
      id: 'lessons',
      title: 'Lessons',
      hint: 'A review applies to the current version of the lesson. Open the lesson to read it and to check its citations, which are recorded one by one in its References section.',
      items: queue.lessons,
      counts: summary.lessons,
    },
    {
      id: 'concepts',
      title: 'Concepts',
      hint: 'Check the title and the summary shown here.',
      items: queue.concepts,
      counts: summary.concepts,
    },
    {
      id: 'links',
      title: 'Links between concepts',
      hint: 'Check that the relation and its stated reason are correct. A thematic link is not a prerequisite.',
      items: queue.links,
      counts: summary.links,
    },
  ];

  return (
    <div className="max-w-5xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        / <span>Review queue</span>
      </nav>
      <header className="mt-3 max-w-3xl">
        <h1 className="text-2xl font-semibold">Review queue</h1>
        <p className="mt-1 text-muted">
          Marking a record as reviewed tells everyone in {workspace.name} that you have checked it. Your name and the time
          are shown next to it, and every decision is kept in its history.
        </p>
      </header>

      {workspace.isDemo ? (
        <div className="mt-5 max-w-3xl">
          <DemoNotice>
            Reviews recorded here are part of the demo. They do not mean a subject expert has checked this content.
          </DemoNotice>
        </div>
      ) : null}

      <p className="mt-6 max-w-3xl text-sm text-muted" data-testid="review-count-citations">
        Citations confirmed against their source: {summary.citations.confirmed} of {summary.citations.total}
        {summary.citations.problems > 0 ? `, ${summary.citations.problems} with a reported problem` : ''}.
      </p>

      {groups.map((group) => (
        <section key={group.id} className="mt-8" aria-labelledby={`queue-${group.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`queue-${group.id}`} className="text-lg font-semibold">
              {group.title}
            </h2>
            <p className="text-sm text-muted" data-testid={`review-count-${group.id}`}>
              {group.counts.reviewed} of {group.counts.total} reviewed
            </p>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-muted">{group.hint}</p>
          {group.items.length === 0 ? (
            <div className="mt-3">
              <EmptyState title={`No ${group.title.toLowerCase()} in this workspace`} />
            </div>
          ) : (
            <ul className="panel mt-3 divide-y divide-line">
              {group.items.map((item) => (
                <li key={item.id} className="grid gap-x-6 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_17rem]">
                  <div className="min-w-0">
                    {item.href ? (
                      <Link href={item.href} className="link font-medium">
                        {item.title}
                      </Link>
                    ) : (
                      <p className="font-medium">{item.title}</p>
                    )}
                    {item.detail ? <p className="mt-0.5 text-sm text-muted">{item.detail}</p> : null}
                    <p className="mt-1">
                      <ReviewNote status={item.reviewStatus} reviewedAt={item.reviewedAt} reviewedByName={item.reviewedByName} />
                    </p>
                  </div>
                  <ReviewControl targetType={item.targetType} targetId={item.id} status={item.reviewStatus} subject={item.title} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
