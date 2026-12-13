import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  UNCHECKED_REFERENCE,
  accessLevelLabels,
  reviewStatusLabels,
  summarizeReferenceChecks,
} from '@research-atlas/domain';
import { LessonProgress } from '@/components/learn/lesson-progress';
import { ReferenceCheckControl } from '@/components/learn/reference-check-control';
import { ReviewControl } from '@/components/learn/review-control';
import { Markdown } from '@/components/learn/markdown';
import { ProgressPill, ReviewNote } from '@/components/ui/status';
import { formatTimestamp } from '@/lib/format';
import { LessonWidget } from '@/components/widgets/registry';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getLesson } from '@/server/repos/lessons';
import { listLessonVersions } from '@/server/repos/lesson-authoring';
import { listReferenceCheckHistory } from '@/server/repos/reference-checks';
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
      const checkHistory = (await listReferenceCheckHistory(db, workspace.workspaceId, lesson.id)) ?? [];
      const versions = (await listLessonVersions(db, workspace.workspaceId, lesson.id)) ?? [];
      return {
        lesson,
        history,
        checkHistory,
        versions,
        canReview: workspace.canReview,
        canCurate: workspace.canCurate,
        isGuest: workspace.role === 'guest',
      };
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
  const { lesson, history, checkHistory, versions, canReview, canCurate, isGuest } = loaded;
  const references = lesson.body.references;
  const citations = summarizeReferenceChecks(references.map((reference) => reference.id), lesson.referenceChecks);
  const citationNumber = new Map(references.map((reference, index) => [reference.id, index + 1]));
  const reviewCaution = [
    citations.unchecked > 0
      ? `${citations.unchecked} of ${citations.total} citations in this lesson have not been checked against their source.`
      : '',
    citations.problems > 0
      ? `${citations.problems} ${citations.problems === 1 ? 'citation has' : 'citations have'} a reported problem.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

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
          {references.length === 0 ? (
            <p className="text-muted">This lesson lists no references.</p>
          ) : (
            <>
              <p className="max-w-[68ch] text-sm text-muted" data-testid="citation-summary">
                {citations.confirmed} of {citations.total} citations confirmed against their source
                {citations.problems > 0 ? `, ${citations.problems} with a reported problem` : ''}.
                {canReview
                  ? ' Confirm a citation only after comparing it with the source itself; the link next to it is the quickest way there.'
                  : ''}
              </p>
              <ol className="mt-4 max-w-[68ch] list-decimal space-y-5 pl-5 text-[0.97rem]">
                {references.map((reference, index) => {
                  const href = reference.doi ? `https://doi.org/${reference.doi}` : reference.url;
                  const check = lesson.referenceChecks[reference.id] ?? UNCHECKED_REFERENCE;
                  return (
                    <li key={reference.id} data-testid={`reference-${reference.id}`}>
                      {reference.citation}{' '}
                      {href ? (
                        <a href={href} className="link break-all" rel="noreferrer noopener">
                          {reference.doi ? `doi:${reference.doi}` : href}
                        </a>
                      ) : null}
                      {check.status === 'problem' ? (
                        <span className="mt-1.5 block rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
                          <strong className="font-semibold">Problem reported</strong>
                          {check.checkedByName ? ` by ${check.checkedByName}` : ''}
                          {check.checkedAt ? (
                            <>
                              {' on '}
                              <time dateTime={check.checkedAt}>{formatTimestamp(check.checkedAt)}</time>
                            </>
                          ) : null}
                          : {check.note}
                        </span>
                      ) : check.status === 'confirmed' ? (
                        <span className="mt-0.5 block text-sm text-ok">
                          Checked against the source{check.checkedByName ? ` by ${check.checkedByName}` : ''}
                          {check.checkedAt ? (
                            <>
                              {' on '}
                              <time dateTime={check.checkedAt}>{formatTimestamp(check.checkedAt)}</time>
                            </>
                          ) : null}
                          .{check.note ? ` Note: ${check.note}` : ''}
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-sm text-muted">Not yet checked against the source.</span>
                      )}
                      {canReview ? (
                        <ReferenceCheckControl
                          lessonId={lesson.id}
                          referenceId={reference.id}
                          status={check.status}
                          subject={`citation ${index + 1}`}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              {checkHistory.length > 0 ? (
                <details className="mt-5 max-w-[68ch] text-sm" data-testid="citation-history">
                  <summary className="cursor-pointer font-medium">Citation check history ({checkHistory.length})</summary>
                  <ol className="mt-2 space-y-3">
                    {checkHistory.map((entry) => (
                      <li key={entry.id}>
                        <span className="block">
                          Citation {citationNumber.get(entry.referenceId) ?? `"${entry.referenceId}"`}:{' '}
                          {entry.outcome === 'confirmed' ? 'confirmed' : entry.outcome === 'problem' ? 'problem reported' : 'check cleared'}
                          {entry.checkerName ? ` by ${entry.checkerName}` : ''}, version {entry.lessonVersion}
                        </span>
                        <time dateTime={entry.createdAt} className="block text-muted">
                          {formatTimestamp(entry.createdAt)}
                        </time>
                        {entry.selfCheck ? <span className="block text-muted">The checker also authored this lesson.</span> : null}
                        {entry.note ? <span className="mt-0.5 block">Note: {entry.note}</span> : null}
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </>
          )}
          <p className="mt-6 max-w-[68ch] text-sm text-muted">
            Content license: {lesson.contentLicense} Shared with: {accessLevelLabels[lesson.access].toLowerCase()}.
          </p>
        </LessonSection>
      </article>

      <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
        <div className="panel p-4">
          <LessonProgress lessonId={lesson.id} initialStatus={lesson.progress} />
          {lesson.progressDetail.lessonVersion !== null &&
          lesson.progressDetail.lessonVersion < lesson.version &&
          lesson.progress !== 'not_started' ? (
            <p className="mt-2 text-sm text-warn" data-testid="progress-version-note">
              You worked on version {lesson.progressDetail.lessonVersion}. The lesson has changed since; this is version{' '}
              {lesson.version}.
            </p>
          ) : null}
        </div>

        <section aria-labelledby="versions-heading" data-testid="lesson-versions">
          <h2 id="versions-heading" className="text-sm font-semibold">
            Versions
          </h2>
          <ol className="mt-2 space-y-2 text-sm">
            {versions.slice(0, 5).map((version) => (
              <li key={version.version}>
                Version {version.version}
                {version.version === lesson.version ? ' (current)' : ''}
                {version.publishedByName ? `, by ${version.publishedByName}` : ''}
                <time dateTime={version.publishedAt} className="block text-muted">
                  {formatTimestamp(version.publishedAt)}
                </time>
                {version.changeNote ? <span className="block text-muted">Note: {version.changeNote}</span> : null}
              </li>
            ))}
          </ol>
          {versions.length > 5 ? <p className="mt-1 text-sm text-muted">{versions.length - 5} earlier versions are kept.</p> : null}
          {canCurate ? (
            <Link href={`/learn/lessons/${lesson.slug}/edit`} className="btn mt-3">
              Edit lesson
            </Link>
          ) : null}
        </section>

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
                    reviewCaution
                      ? `${reviewCaution} Reviewing the lesson does not change the state of its citations.`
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
