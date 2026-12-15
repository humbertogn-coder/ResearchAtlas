import type { Metadata } from 'next';
import Link from 'next/link';
import { summarizePathProgress, type GraphNeighborhood, type ProgressStatus } from '@research-atlas/domain';
import { LearnExplorer } from '@/components/learn/learn-explorer';
import { DemoNotice, EmptyState, ProgressPill } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getNeighborhood } from '@/server/repos/graph';
import { listLessons, listPaths } from '@/server/repos/lessons';
import { getReviewSummary } from '@/server/repos/reviews';

export const metadata: Metadata = { title: 'Learn' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await requireContext();
  const workspace = context.active;
  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">Learn</h1>
        <div className="mt-6">
          <EmptyState title="Join a workspace to see its lessons" />
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const requestedFocus = first(params.focus);
  const requestedReach = first(params.reach);
  const view = first(params.view) === 'list' ? 'list' : 'map';

  const data = await asUser(
    context.user.id,
    async (db) => {
      const paths = await listPaths(db, workspace.workspaceId);
      const lessons = await listLessons(db, workspace.workspaceId);
      const everything = await getNeighborhood(db, workspace.workspaceId, { depth: 1 });
      const review = await getReviewSummary(db, workspace.workspaceId);
      const all = everything as GraphNeighborhood; // without a focus the result is never null

      // Default center: the concept of the learner's next lesson, so the first
      // thing shown is a small neighborhood rather than the whole graph.
      const path = paths.find((p) => p.steps.length > 0);
      const summary = path ? summarizePathProgress(path.steps.map((step) => step.lesson.progress)) : null;
      const nextLessonId = path && summary?.nextIndex != null ? path.steps[summary.nextIndex]?.lesson.id : undefined;
      const defaultFocus = lessons.find((lesson) => lesson.id === nextLessonId)?.concept.id ?? null;

      const wantsAll = requestedReach === 'all' || (!requestedFocus && !defaultFocus);
      const focus = requestedFocus && UUID.test(requestedFocus) ? requestedFocus.toLowerCase() : defaultFocus;
      const depth = requestedReach === '1' ? 1 : 2;

      let graph: GraphNeighborhood | null = null;
      let focusMissing = false;
      if (!wantsAll && focus) {
        graph = await getNeighborhood(db, workspace.workspaceId, { focus, depth });
        focusMissing = graph === null;
      }
      return {
        paths,
        lessons,
        review,
        all,
        graph: graph ?? all,
        reach: graph ? (depth === 1 ? '1' : '2') : 'all',
        focusMissing: focusMissing || Boolean(requestedFocus && !UUID.test(requestedFocus)),
      } as const;
    },
    { readOnly: true },
  );

  const lessonProgress: Record<string, ProgressStatus> = Object.fromEntries(
    data.lessons.map((lesson) => [lesson.id, lesson.progress]),
  );

  return (
    <div className="max-w-[78rem]">
      <header className="max-w-3xl">
        <h1 className="text-2xl font-semibold">Learn</h1>
        <p className="mt-1 text-muted">
          Concepts, what each one builds on, and the lessons that teach them. Your progress is visible only to you.
        </p>
      </header>

      <div className="mt-5 max-w-3xl space-y-3">
        {workspace.isDemo ? (
          <DemoNotice>
            These concepts and lessons are original drafts written for the demo. Reviews recorded here come from demo
            accounts, not from a subject expert.
          </DemoNotice>
        ) : null}
        <p className="text-sm text-muted" data-testid="review-summary">
          Reviewed so far: {data.review.lessons.reviewed} of {data.review.lessons.total} lessons and{' '}
          {data.review.concepts.reviewed} of {data.review.concepts.total} concepts. Citations confirmed against their
          source: {data.review.citations.confirmed} of {data.review.citations.total}.{' '}
          {workspace.canReview ? (
            <Link href="/learn/review" className="link">
              Open the review queue
            </Link>
          ) : null}
        </p>
      </div>

      {data.paths.map((path) => {
        const summary = summarizePathProgress(path.steps.map((step) => step.lesson.progress));
        return (
          <section key={path.id} className="mt-8" aria-labelledby={`path-${path.id}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`path-${path.id}`} className="text-lg font-semibold">
                {path.title}
              </h2>
              <p className="text-sm text-muted">
                {summary.completed} of {summary.total} completed
                {workspace.canCurate ? (
                  <Link href={`/learn/paths/${path.id}/edit`} className="link ml-4" aria-label={`Edit learning path: ${path.title}`}>
                    Edit path
                  </Link>
                ) : null}
              </p>
            </div>
            <p className="mt-1 max-w-3xl text-[0.95rem] text-muted">{path.description}</p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {path.steps.map((step, index) => (
                <li key={step.lesson.id} className="panel flex flex-col p-4">
                  <p className="text-sm text-muted">
                    Step {index + 1}, about {step.lesson.estimatedMinutes} min
                  </p>
                  <Link href={`/learn/lessons/${step.lesson.slug}`} className="link mt-1 font-medium">
                    {step.lesson.title}
                  </Link>
                  {step.note ? <p className="mt-1 text-sm text-muted">{step.note}</p> : null}
                  <p className="mt-auto pt-3">
                    <ProgressPill status={step.lesson.progress} />
                  </p>
                </li>
              ))}
            </ol>
          </section>
        );
      })}

      <section className="mt-10" aria-labelledby="map-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="map-heading" className="text-lg font-semibold">
            Concept map
          </h2>
          {workspace.canCurate ? (
            <div className="flex flex-wrap gap-2">
              <Link href="/learn/concepts/new" className="btn">
                Add a concept
              </Link>
              <Link href="/learn/paths/new" className="btn">
                New learning path
              </Link>
            </div>
          ) : null}
        </div>
        {data.focusMissing ? (
          <p role="status" className="mt-2 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
            That concept is not available in this workspace. Showing the default view instead.
          </p>
        ) : null}
        <div className="mt-4">
          <LearnExplorer
            graph={data.graph}
            concepts={data.all.nodes.map((node) => ({ id: node.id, title: node.title }))}
            lessonProgress={lessonProgress}
            view={view}
            reach={data.reach}
            canCurate={workspace.canCurate}
          />
        </div>
      </section>

      <section className="mt-12" aria-labelledby="lessons-heading">
        <h2 id="lessons-heading" className="text-lg font-semibold">
          All lessons
        </h2>
        {data.lessons.length === 0 ? (
          <div className="mt-3 max-w-3xl">
            <EmptyState title="No lessons are shared with you in this workspace" />
          </div>
        ) : (
          <ul className="panel mt-3 max-w-4xl divide-y divide-line">
            {data.lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4">
                <div className="min-w-0 max-w-[60ch]">
                  <Link href={`/learn/lessons/${lesson.slug}`} className="link font-medium">
                    {lesson.title}
                  </Link>
                  <p className="mt-0.5 text-sm text-muted">{lesson.summary}</p>
                  <p className="mt-1 text-sm text-muted">
                    Teaches {lesson.concept.title}. {lesson.level[0]!.toUpperCase() + lesson.level.slice(1)}, about{' '}
                    {lesson.estimatedMinutes} minutes{lesson.hasWidget ? ', with an interactive example' : ''}.
                  </p>
                </div>
                <ProgressPill status={lesson.progress} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
