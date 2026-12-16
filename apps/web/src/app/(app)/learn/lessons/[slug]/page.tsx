import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  UNCHECKED_REFERENCE,
  accessLevelLabels,
  lessonLevelLabels,
  localizeLesson,
  splitSectionParts,
  summarizeReferenceChecks,
  type Lang,
} from '@research-atlas/domain';
import { LessonProgress } from '@/components/learn/lesson-progress';
import { LevelBadge } from '@/components/learn/level-badge';
import { ReferenceCheckControl } from '@/components/learn/reference-check-control';
import { ReviewControl } from '@/components/learn/review-control';
import { Markdown } from '@/components/learn/markdown';
import { ProgressPill, ReviewNote } from '@/components/ui/status';
import { formatTimestamp } from '@/lib/format';
import { outdatedTranslationNote, reviewStatusLabel, uiText } from '@/lib/ui-text';
import { LessonWidget } from '@/components/widgets/registry';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getLang } from '@/server/lang';
import { getLesson, listLessons } from '@/server/repos/lessons';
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
      // Other lessons on the same concept, usually the same topic at another level.
      const siblings = (await listLessons(db, workspace.workspaceId)).filter(
        (other) => other.concept.id === lesson.concept.id && other.id !== lesson.id,
      );
      return {
        lesson,
        siblings,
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
  const lang = await getLang();
  if (!loaded) return { title: lang === 'es' ? 'Lección no encontrada' : 'Lesson not found' };
  return { title: localizeLesson(loaded.lesson, lang).title };
}

export default async function LessonPage({ params }: { params: Params }) {
  const loaded = await loadLesson((await params).slug);
  if (!loaded) notFound();
  const lang = await getLang();
  const text = uiText[lang].lesson;
  const { lesson, siblings, history, checkHistory, versions, canReview, canCurate, isGuest } = loaded;
  const content = localizeLesson(lesson, lang);
  // The language of the text actually shown, for screen readers and hyphenation.
  const contentLang: Lang = content.status === 'translated' || content.status === 'outdated' ? 'es' : 'en';
  const conceptTitle = lang === 'es' ? (lesson.concept.titleEs ?? lesson.concept.title) : lesson.concept.title;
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
    { id: 'concept', label: text.sections.concept },
    { id: 'theory', label: text.sections.theory },
    { id: 'code', label: text.sections.code },
    { id: 'example', label: text.sections.example },
    ...(lesson.widgetKey ? [{ id: 'try-it', label: text.sections.tryIt }] : []),
    { id: 'references', label: text.sections.references },
  ];

  return (
    <div className="mx-auto grid max-w-[72rem] gap-10 xl:grid-cols-[minmax(0,1fr)_17rem]">
      <article className="min-w-0" lang={contentLang}>
        <nav aria-label={lang === 'es' ? 'Ruta de navegación' : 'Breadcrumb'} className="text-sm text-muted" lang={lang}>
          <Link href="/learn" className="link">
            {text.breadcrumb}
          </Link>{' '}
          / <span>{conceptTitle}</span>
        </nav>
        <header className="mt-3 max-w-[68ch]">
          <h1 className="font-serif text-[2.1rem] leading-tight font-semibold">{content.title}</h1>
          <p className="mt-3 text-lg text-muted">{content.summary}</p>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted" lang={lang}>
            <LevelBadge level={lesson.level} lang={lang} />
            <span>{text.facts(lessonLevelLabels[lang][lesson.level], lesson.estimatedMinutes, lesson.version)}</span>
          </p>
          {lang === 'es' && content.status === 'missing' ? (
            <p className="mt-3 rounded-md border border-line bg-sunken px-3 py-2 text-sm" lang="es" data-testid="translation-note">
              {text.translationMissing}
            </p>
          ) : null}
          {content.status === 'outdated' && content.basedOnVersion !== null ? (
            <p className="mt-3 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn" lang="es" data-testid="translation-note">
              {outdatedTranslationNote(content.basedOnVersion, lesson.version)}
            </p>
          ) : null}
          {siblings.length > 0 ? (
            <div className="mt-4 rounded-md border border-line px-3 py-2 text-sm" lang={lang} data-testid="other-levels">
              <span className="font-medium">{text.otherLevels}:</span>
              <ul className="mt-1 space-y-1">
                {siblings.map((other) => (
                  <li key={other.id} className="flex flex-wrap items-center gap-2">
                    <LevelBadge level={other.level} lang={lang} />
                    <Link href={`/learn/lessons/${other.slug}`} className="link">
                      {lang === 'es' && other.es ? other.es.title : other.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {lesson.reviewStatus === 'reviewed' ? (
            <p className="mt-4 rounded-md border border-ok bg-ok-soft px-3 py-2 text-sm text-ok" data-testid="review-banner" lang={lang}>
              <ReviewNote status="reviewed" reviewedAt={lesson.reviewedAt} reviewedByName={lesson.reviewedByName} lang={lang} />
              <span className="block">{text.reviewCovers(lesson.reviewedVersion ?? lesson.version, lesson.isDemo)}</span>
            </p>
          ) : (
            <p className="mt-4 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn" data-testid="review-banner" lang={lang}>
              <strong className="font-semibold">{reviewStatusLabel(lesson.reviewStatus, lang)}.</strong> {text.notReviewed(lesson.isDemo)}
            </p>
          )}
        </header>

        <section aria-labelledby="objectives" className="mt-8 max-w-[68ch]">
          <h2 id="objectives" className="text-base font-semibold" lang={lang}>
            {text.objectives}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {content.objectives.map((objective) => (
              <li key={objective}>{objective}</li>
            ))}
          </ul>
        </section>

        <LessonSection id="concept" title={text.sections.concept} lang={lang}>
          <SectionText markdown={content.concept} lang={lang} />
        </LessonSection>

        <LessonSection id="theory" title={text.sections.theory} lang={lang}>
          <SectionText markdown={content.theory} lang={lang} />
          {content.assumptions.length ? (
            <div className="mt-6 max-w-[68ch] border-l-[3px] border-accent pl-4">
              <h3 className="text-base font-semibold" lang={lang}>
                {text.assumptions}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.97rem]">
                {content.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </LessonSection>

        <LessonSection id="code" title={text.sections.code} lang={lang}>
          <SectionText markdown={content.code} lang={lang} />
        </LessonSection>

        <LessonSection id="example" title={text.sections.example} lang={lang}>
          <SectionText markdown={content.example} lang={lang} />
        </LessonSection>

        {lesson.widgetKey ? (
          <LessonSection id="try-it" title={text.sections.tryIt} lang={lang}>
            <LessonWidget widgetKey={lesson.widgetKey} lang={lang} />
          </LessonSection>
        ) : null}

        <LessonSection id="references" title={text.sections.references} lang={lang}>
          {references.length === 0 ? (
            <p className="text-muted" lang={lang}>
              {text.noReferences}
            </p>
          ) : (
            <>
              <p className="max-w-[68ch] text-sm text-muted" data-testid="citation-summary" lang={lang}>
                {text.citationSummary(citations.confirmed, citations.total, citations.problems)}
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
                        <span className="mt-0.5 block text-sm text-muted" lang={lang}>
                          {text.notChecked}
                        </span>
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
          <p className="mt-6 max-w-[68ch] text-sm text-muted" lang={lang === 'es' ? 'es' : 'en'}>
            {text.license(lesson.contentLicense, accessLevelLabels[lesson.access].toLowerCase())}
          </p>
        </LessonSection>
      </article>

      <aside className="space-y-6 xl:sticky xl:top-20 xl:self-start">
        <div className="panel p-4">
          <LessonProgress lessonId={lesson.id} initialStatus={lesson.progress} lang={lang} />
          {lesson.progressDetail.lessonVersion !== null &&
          lesson.progressDetail.lessonVersion < lesson.version &&
          lesson.progress !== 'not_started' ? (
            <p className="mt-2 text-sm text-warn" data-testid="progress-version-note">
              {text.progressOutdated(lesson.progressDetail.lessonVersion, lesson.version)}
            </p>
          ) : null}
        </div>

        <section aria-labelledby="versions-heading" data-testid="lesson-versions">
          <h2 id="versions-heading" className="text-sm font-semibold">
            {lang === 'es' ? 'Versiones' : 'Versions'}
          </h2>
          <ol className="mt-2 space-y-2 text-sm">
            {versions.slice(0, 5).map((version) => (
              <li key={version.version}>
                {lang === 'es' ? 'Versión' : 'Version'} {version.version}
                {version.version === lesson.version ? (lang === 'es' ? ' (actual)' : ' (current)') : ''}
                {version.publishedByName ? (lang === 'es' ? `, por ${version.publishedByName}` : `, by ${version.publishedByName}`) : ''}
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
              {lang === 'es' ? 'Editar la lección' : 'Edit lesson'}
            </Link>
          ) : null}
        </section>

        <nav aria-label={text.onThisPage} className="hidden xl:block">
          <h2 className="text-sm font-semibold">{text.onThisPage}</h2>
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
              {lang === 'es' ? 'Revisión' : 'Review'}
            </h2>
            <p className="mt-2">
              <ReviewNote status={lesson.reviewStatus} reviewedAt={lesson.reviewedAt} reviewedByName={lesson.reviewedByName} lang={lang} />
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
            {text.buildsOn}
          </h2>
          {lesson.prerequisites.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{text.noPrerequisites(conceptTitle)}</p>
          ) : (
            <ul className="mt-2 space-y-3 text-[0.95rem]">
              {lesson.prerequisites.map((prerequisite) => (
                <li key={prerequisite.concept.id}>
                  <Link href={`/learn?focus=${prerequisite.concept.id}`} className="link">
                    {lang === 'es' ? (prerequisite.concept.titleEs ?? prerequisite.concept.title) : prerequisite.concept.title}
                  </Link>
                  {prerequisite.lessons.map((item) => (
                    <span key={item.id} className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                      <Link href={`/learn/lessons/${item.slug}`} className="link">
                        {text.lessonPrefix}: {lang === 'es' ? (item.titleEs ?? item.title) : item.title}
                      </Link>
                      <LevelBadge level={item.level} lang={lang} />
                      <ProgressPill status={item.progress} lang={lang} />
                    </span>
                  ))}
                  {prerequisite.lessons.length === 0 ? <span className="block text-sm text-muted">{text.noLessonYet}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

/** A lesson section: Markdown with interactive figures wherever a line reads {{widget:key}}. */
function SectionText({ markdown, lang }: { markdown: string; lang: Lang }) {
  return (
    <>
      {splitSectionParts(markdown).map((part, index) =>
        part.kind === 'markdown' ? (
          <Markdown key={index}>{part.text}</Markdown>
        ) : (
          <LessonWidget key={index} widgetKey={part.key} lang={lang} />
        ),
      )}
    </>
  );
}

function LessonSection({ id, title, lang, children }: { id: string; title: string; lang?: Lang; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-12 scroll-mt-20">
      <h2 id={id} className="border-b border-line pb-2 font-serif text-2xl font-semibold" lang={lang}>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
