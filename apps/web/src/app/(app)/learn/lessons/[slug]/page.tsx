import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { accessLevelLabels, reviewStatusLabels } from '@research-atlas/domain';
import { LessonProgress } from '@/components/learn/lesson-progress';
import { ReviewControl } from '@/components/learn/review-control';
import { Markdown } from '@/components/learn/markdown';
import { ProgressPill, ReviewNote } from '@/components/ui/status';
import { formatTimestamp } from '@/lib/format';
import { LessonWidget } from '@/components/widgets/registry';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getLesson } from '@/server/repos/lessons';
import { listReviewHistory } from '@/server/repos/reviews';

type Params = Promise<{ slug: string }>;

const SLUG = /^[a-z0-9][a-z0-9-]{1,80}$/;

async function loadLesson(slug: string) {
  const context = await requireContext();
  if (!context.active || !SLUG.test(slug)) return null;
  const workspace = context.active;
  // A lesson of another workspace, or one not shared with this user, is
  // indistinguishable from a lesson that does not exist.
  return asUser(
    context.user.id,
    async (db) => {
      const lesson = await getLesson(db, workspace.workspaceId, { slug });
      if (!lesson) return null;
      // Row-level security returns an empty history to guests.
      const history = await listReviewHistory(db, workspace.workspaceId, 'lesson', lesson.id);
      return { lesson, history, canReview: workspace.canReview, isGuest: workspace.role === 'guest' };
    },
    { readOnly: true },
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const loaded = await loadLesson((await params).slug);
  return { title: loaded?.lesson.title ?? 'Lesson not found' };
}

export default async function LessonPage({ params }: { params: Params }) {
  const loaded = await loadLesson((await params).slug);
  if (!loaded) notFound();
  const { lesson, history, canReview, isGuest } = loaded;
  const uncheckedReferences = lesson.body.references.filter((reference) => reference.verification !== 'verified').length;

  const sections = [
    { id: 'concept', label: 'Concept' },
    { id: 'theory', label: 'Theory' },
    { id: 'code', label: 'Code' },
    { id: 'example', label: 'Example' },
    ...(lesson.widgetKey ? [{ id: 'try-it', label: 'Try it' }] : []),
    { id: 'references', label: 'References' },
  ];

  return (
    <div className="mx-auto grid max-w-[72rem] gap-10 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/learn" className="link">
            Learn
          </Link>{' '}
          / <span>{lesson.concept.title}</span>
        </nav>
        <header className="mt-3 max-w-[68ch]">
          <h1 className="font-serif text-[2.1rem] leading-tight font-semibold">{lesson.title}</h1>
          <p className="mt-3 text-lg text-muted">{lesson.summary}</p>
          <p className="mt-3 text-sm text-muted">
            {lesson.level[0]!.toUpperCase() + lesson.level.slice(1)} lesson, about {lesson.estimatedMinutes} minutes. Version{' '}
            {lesson.version}.
          </p>
          {lesson.reviewStatus === 'reviewed' ? (
            <p className="mt-4 rounded-md border border-ok bg-ok-soft px-3 py-2 text-sm text-ok" data-testid="review-banner">
              <ReviewNote status="reviewed" reviewedAt={lesson.reviewedAt} reviewedByName={lesson.reviewedByName} />
              <span className="block">
                The review covers version {lesson.reviewedVersion} of this lesson
                {lesson.isDemo ? '. In this demo workspace it was recorded by a demo account, not by a subject expert' : ''}.
              </span>
            </p>
          ) : (
            <p className="mt-4 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn" data-testid="review-banner">
              <strong className="font-semibold">{reviewStatusLabels[lesson.reviewStatus]}.</strong> No reviewer has checked
              this lesson yet{lesson.isDemo ? '. It was written as demo content' : ''}. Verify anything you intend to rely
              on.
            </p>
          )}
        </header>

        <section aria-labelledby="objectives" className="mt-8 max-w-[68ch]">
          <h2 id="objectives" className="text-base font-semibold">
            After this lesson you can
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {lesson.body.objectives.map((objective) => (
              <li key={objective}>{objective}</li>
            ))}
          </ul>
        </section>

        <LessonSection id="concept" title="Concept">
          <Markdown>{lesson.body.concept}</Markdown>
        </LessonSection>

        <LessonSection id="theory" title="Theory">
          <Markdown>{lesson.body.theory}</Markdown>
          {lesson.body.assumptions.length ? (
            <div className="mt-6 max-w-[68ch] border-l-[3px] border-accent pl-4">
              <h3 className="text-base font-semibold">Assumptions in this lesson</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.97rem]">
                {lesson.body.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </LessonSection>

        <LessonSection id="code" title="Code">
          <Markdown>{lesson.body.code}</Markdown>
        </LessonSection>

        <LessonSection id="example" title="Example">
          <Markdown>{lesson.body.example}</Markdown>
        </LessonSection>

        {lesson.widgetKey ? (
          <LessonSection id="try-it" title="Try it">
            <LessonWidget widgetKey={lesson.widgetKey} />
          </LessonSection>
        ) : null}

        <LessonSection id="references" title="References">
          {lesson.body.references.length === 0 ? (
            <p className="text-muted">This lesson lists no references.</p>
          ) : (
            <ol className="max-w-[68ch] list-decimal space-y-3 pl-5 text-[0.97rem]">
              {lesson.body.references.map((reference) => {
                const href = reference.doi ? `https://doi.org/${reference.doi}` : reference.url;
                return (
                  <li key={reference.id}>
                    {reference.citation}{' '}
                    {href ? (
                      <a href={href} className="link break-all" rel="noreferrer noopener">
                        {reference.doi ? `doi:${reference.doi}` : href}
                      </a>
                    ) : null}
                    <span className="block text-sm text-muted">
                      {reference.verification === 'verified'
                        ? '✓ Citation checked against the source by a reviewer.'
                        : 'Citation not yet checked against the source by a reviewer.'}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-6 max-w-[68ch] text-sm text-muted">
            Content license: {lesson.contentLicense} Shared with: {accessLevelLabels[lesson.access].toLowerCase()}.
          </p>
        </LessonSection>
      </article>

      <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
        <div className="panel p-4">
          <LessonProgress lessonId={lesson.id} initialStatus={lesson.progress} />
        </div>

        <nav aria-label="On this page" className="hidden xl:block">
          <h2 className="text-sm font-semibold">On this page</h2>
          <ul className="mt-2 space-y-1.5 text-[0.95rem]">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="link">
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {isGuest ? null : (
          <section aria-labelledby="review-heading" data-testid="lesson-review">
            <h2 id="review-heading" className="text-sm font-semibold">
              Review
            </h2>
            <p className="mt-2">
              <ReviewNote status={lesson.reviewStatus} reviewedAt={lesson.reviewedAt} reviewedByName={lesson.reviewedByName} />
            </p>
            {canReview ? (
              <div className="mt-3">
                <ReviewControl
                  targetType="lesson"
                  targetId={lesson.id}
                  status={lesson.reviewStatus}
                  subject={lesson.title}
                  caution={
                    uncheckedReferences > 0
                      ? `${uncheckedReferences} of ${lesson.body.references.length} citations in this lesson have not been checked against their source. Reviewing the lesson does not mark them as checked.`
                      : undefined
                  }
                />
              </div>
            ) : null}
            {history.length > 0 ? (
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-medium">Review history ({history.length})</summary>
                <ol className="mt-2 space-y-3">
                  {history.map((entry) => (
                    <li key={entry.id}>
                      <span className="block">
                        {entry.decision === 'approved' ? 'Marked as reviewed' : 'Review reopened'}
                        {entry.reviewerName ? ` by ${entry.reviewerName}` : ''}
                        {entry.lessonVersion ? `, version ${entry.lessonVersion}` : ''}
                      </span>
                      <time dateTime={entry.createdAt} className="block text-muted">
                        {formatTimestamp(entry.createdAt)}
                      </time>
                      {entry.selfReview ? <span className="block text-muted">The reviewer also authored this lesson.</span> : null}
                      {entry.note ? <span className="mt-0.5 block">Note: {entry.note}</span> : null}
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </section>
        )}

        <section aria-labelledby="prerequisites-heading">
          <h2 id="prerequisites-heading" className="text-sm font-semibold">
            Builds on
          </h2>
          {lesson.prerequisites.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No prerequisites are recorded for {lesson.concept.title}.</p>
          ) : (
            <ul className="mt-2 space-y-3 text-[0.95rem]">
              {lesson.prerequisites.map((prerequisite) => (
                <li key={prerequisite.concept.id}>
                  <Link href={`/learn?focus=${prerequisite.concept.id}`} className="link">
                    {prerequisite.concept.title}
                  </Link>
                  {prerequisite.lessons.map((item) => (
                    <span key={item.id} className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                      <Link href={`/learn/lessons/${item.slug}`} className="link">
                        Lesson: {item.title}
                      </Link>
                      <ProgressPill status={item.progress} />
                    </span>
                  ))}
                  {prerequisite.lessons.length === 0 ? <span className="block text-sm text-muted">No lesson yet</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

function LessonSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12 scroll-mt-20">
      <h2 id={id} className="border-b border-line pb-2 font-serif text-2xl font-semibold">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
