import type { Metadata } from 'next';
import Link from 'next/link';
import {
  lessonLevelDescriptions,
  lessonLevelLabels,
  lessonLevels,
  summarizePathProgress,
  type GraphNeighborhood,
  type Lang,
  type LessonLevel,
  type ProgressStatus,
} from '@research-atlas/domain';
import { LearnExplorer } from '@/components/learn/learn-explorer';
import { LevelBadge } from '@/components/learn/level-badge';
import { DemoNotice, EmptyState, ProgressPill } from '@/components/ui/status';
import { uiText } from '@/lib/ui-text';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getLang } from '@/server/lang';
import { getNeighborhood } from '@/server/repos/graph';
import { listConceptTranslations, listLessons, listPaths, type LearningPath } from '@/server/repos/lessons';
import { getReviewSummary } from '@/server/repos/reviews';

export async function generateMetadata(): Promise<Metadata> {
  return { title: uiText[await getLang()].learn.title };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const isLevel = (value: string | undefined): value is LessonLevel => (lessonLevels as readonly string[]).includes(value ?? '');

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await requireContext();
  const lang = await getLang();
  const text = uiText[lang].learn;
  const workspace = context.active;
  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">{text.title}</h1>
        <div className="mt-6">
          <EmptyState title={text.joinWorkspace} />
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const requestedFocus = first(params.focus);
  const requestedReach = first(params.reach);
  const requestedLevel = first(params.level);
  const level = isLevel(requestedLevel) ? requestedLevel : null;
  const view = first(params.view) === 'list' ? 'list' : 'map';

  const data = await asUser(
    context.user.id,
    async (db) => {
      const paths = await listPaths(db, workspace.workspaceId);
      const lessons = await listLessons(db, workspace.workspaceId);
      const everything = await getNeighborhood(db, workspace.workspaceId, { depth: 1 });
      const review = await getReviewSummary(db, workspace.workspaceId);
      const conceptTranslations = lang === 'es' ? await listConceptTranslations(db, workspace.workspaceId) : new Map();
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
        conceptTranslations,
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

  // Concept and lesson titles in the reader's language, for the concept map.
  const spanishLessonTitles = new Map(data.lessons.filter((lesson) => lesson.es).map((lesson) => [lesson.id, lesson.es!.title]));
  const localizeGraph = (graph: GraphNeighborhood): GraphNeighborhood =>
    lang === 'en'
      ? graph
      : {
          ...graph,
          nodes: graph.nodes.map((node) => {
            const es = data.conceptTranslations.get(node.id);
            return {
              ...node,
              title: es?.title ?? node.title,
              summary: es?.summary ?? node.summary,
              lessons: node.lessons.map((lesson) => ({ ...lesson, title: spanishLessonTitles.get(lesson.id) ?? lesson.title })),
            };
          }),
        };
  const graph = localizeGraph(data.graph);
  const allConcepts = localizeGraph(data.all).nodes.map((node) => ({ id: node.id, title: node.title }));

  const visibleLessons = data.lessons.filter((lesson) => !level || lesson.level === level);
  const levelHref = (value: LessonLevel | null) => {
    const query = new URLSearchParams();
    if (requestedFocus) query.set('focus', requestedFocus);
    if (requestedReach) query.set('reach', requestedReach);
    if (view === 'list') query.set('view', 'list');
    if (value) query.set('level', value);
    const search = query.toString();
    return search ? `/learn?${search}` : '/learn';
  };
  const usedLevels = lessonLevels.filter((value) => data.lessons.some((lesson) => lesson.level === value));

  return (
    <div className="max-w-[78rem]">
      <header className="max-w-3xl">
        <h1 className="text-2xl font-semibold">{text.title}</h1>
        <p className="mt-1 text-muted">{text.intro}</p>
      </header>

      <div className="mt-5 max-w-3xl space-y-3">
        {workspace.isDemo ? <DemoNotice lang={lang}>{text.demo}</DemoNotice> : null}
        <p className="text-sm text-muted" data-testid="review-summary">
          {lang === 'es'
            ? `Revisado hasta ahora: ${data.review.lessons.reviewed} de ${data.review.lessons.total} lecciones y ${data.review.concepts.reviewed} de ${data.review.concepts.total} conceptos. Citas comprobadas contra su fuente: ${data.review.citations.confirmed} de ${data.review.citations.total}.`
            : `Reviewed so far: ${data.review.lessons.reviewed} of ${data.review.lessons.total} lessons and ${data.review.concepts.reviewed} of ${data.review.concepts.total} concepts. Citations confirmed against their source: ${data.review.citations.confirmed} of ${data.review.citations.total}.`}{' '}
          {workspace.canReview ? (
            <Link href="/learn/review" className="link">
              {lang === 'es' ? 'Abrir la cola de revisión' : 'Open the review queue'}
            </Link>
          ) : null}
        </p>
      </div>

      <nav aria-label={text.levelFilter} className="mt-7" data-testid="level-filter">
        <p className="text-sm font-medium">{text.levelFilter}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {[null, ...usedLevels].map((value) => {
            const current = value === level;
            return (
              <li key={value ?? 'all'}>
                <Link
                  href={levelHref(value)}
                  aria-current={current ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm ${
                    current ? 'border-accent bg-accent-soft font-semibold' : 'border-line-strong hover:bg-sunken'
                  }`}
                >
                  {value ? <LevelBadge level={value} lang={lang} compact /> : null}
                  {value ? lessonLevelLabels[lang][value] : text.allLevels}
                </Link>
              </li>
            );
          })}
        </ul>
        {level ? <p className="mt-2 max-w-3xl text-sm text-muted">{lessonLevelDescriptions[lang][level]}</p> : null}
      </nav>

      {data.paths.map((path) => (
        <PathSection key={path.id} path={path} lang={lang} level={level} canCurate={workspace.canCurate} />
      ))}

      <section className="mt-10" aria-labelledby="map-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="map-heading" className="text-lg font-semibold">
            {text.conceptMap}
          </h2>
          {workspace.canCurate ? (
            <div className="flex flex-wrap gap-2">
              <Link href="/learn/concepts/new" className="btn">
                {text.addConcept}
              </Link>
              <Link href="/learn/paths/new" className="btn">
                {text.newPath}
              </Link>
            </div>
          ) : null}
        </div>
        {data.focusMissing ? (
          <p role="status" className="mt-2 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
            {text.focusMissing}
          </p>
        ) : null}
        <div className="mt-4">
          <LearnExplorer
            graph={graph}
            concepts={allConcepts}
            lessonProgress={lessonProgress}
            view={view}
            reach={data.reach}
            canCurate={workspace.canCurate}
            lang={lang}
          />
        </div>
      </section>

      <section className="mt-12" aria-labelledby="lessons-heading">
        <h2 id="lessons-heading" className="text-lg font-semibold">
          {text.allLessons}
          {level ? <span className="ml-2 text-base font-normal text-muted">({lessonLevelLabels[lang][level]})</span> : null}
        </h2>
        {visibleLessons.length === 0 ? (
          <div className="mt-3 max-w-3xl">
            <EmptyState title={text.noLessons} />
          </div>
        ) : (
          <ul className="panel mt-3 max-w-4xl divide-y divide-line">
            {visibleLessons.map((lesson) => {
              const title = lang === 'es' && lesson.es ? lesson.es.title : lesson.title;
              const summary = lang === 'es' && lesson.es ? lesson.es.summary : lesson.summary;
              const concept = lang === 'es' ? (lesson.concept.titleEs ?? lesson.concept.title) : lesson.concept.title;
              return (
                <li key={lesson.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4">
                  <div className="min-w-0 max-w-[60ch]">
                    <Link href={`/learn/lessons/${lesson.slug}`} className="link font-medium">
                      {title}
                    </Link>
                    <p className="mt-0.5 text-sm text-muted">{summary}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      <LevelBadge level={lesson.level} lang={lang} />
                      <span>
                        {text.teaches(concept)}{' '}
                        {text.lessonFacts(lessonLevelLabels[lang][lesson.level], lesson.estimatedMinutes, lesson.hasWidget)}
                      </span>
                      {lang === 'es' && !lesson.es ? <EnglishOnly label={text.englishOnly} /> : null}
                    </p>
                  </div>
                  <ProgressPill status={lesson.progress} lang={lang} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function EnglishOnly({ label }: { label: string }) {
  return (
    <span lang="es" className="rounded border border-line bg-sunken px-1.5 py-0.5 text-xs text-muted">
      {label}
    </span>
  );
}

/**
 * A learning path whose consecutive steps on the same concept are shown
 * together as one topic, with one entry per level (for example a basic lesson
 * with animations followed by an intermediate one with equations and code).
 */
function PathSection({ path, lang, level, canCurate }: { path: LearningPath; lang: Lang; level: LessonLevel | null; canCurate: boolean }) {
  const text = uiText[lang].learn;
  const summary = summarizePathProgress(path.steps.map((step) => step.lesson.progress));
  const title = lang === 'es' ? (path.es?.title ?? path.title) : path.title;
  const description = lang === 'es' ? (path.es?.description ?? path.description) : path.description;

  const topics: { concept: LearningPath['steps'][number]['lesson']['concept']; steps: (LearningPath['steps'][number] & { index: number })[] }[] = [];
  path.steps.forEach((step, index) => {
    const last = topics.at(-1);
    if (last && last.concept.id === step.lesson.concept.id) last.steps.push({ ...step, index });
    else topics.push({ concept: step.lesson.concept, steps: [{ ...step, index }] });
  });
  const grouped = topics.length < path.steps.length;
  const shown = topics
    .map((topic, index) => ({ ...topic, number: index + 1, steps: topic.steps.filter((step) => !level || step.lesson.level === level) }))
    .filter((topic) => topic.steps.length > 0);

  return (
    <section className="mt-8" aria-labelledby={`path-${path.id}`} data-testid={`path-${path.slug}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`path-${path.id}`} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-sm text-muted">
          {text.completedOf(summary.completed, summary.total)}
          {canCurate ? (
            <Link href={`/learn/paths/${path.id}/edit`} className="link ml-4" aria-label={text.editPathLabel(title)}>
              {text.editPath}
            </Link>
          ) : null}
        </p>
      </div>
      <p className="mt-1 max-w-3xl text-[0.95rem] text-muted">{description}</p>
      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{text.noStepsAtLevel}</p>
      ) : (
        <ol className={`mt-4 grid gap-3 sm:grid-cols-2 ${grouped ? 'xl:grid-cols-3' : 'xl:grid-cols-4'}`}>
          {shown.map((topic) => (
            <li key={`${topic.concept.id}-${topic.number}`} className="panel flex flex-col p-4">
              {grouped ? (
                <p className="text-sm text-muted">
                  {text.topic(topic.number)}:{' '}
                  <span className="font-medium text-ink">
                    {lang === 'es' ? (topic.concept.titleEs ?? topic.concept.title) : topic.concept.title}
                  </span>
                </p>
              ) : null}
              {grouped ? (
                <ul className="mt-2 space-y-3">
                  {topic.steps.map((step) => (
                    <li key={step.lesson.id} className="flex flex-col">
                      <StepCard step={step} path={path} lang={lang} grouped />
                    </li>
                  ))}
                </ul>
              ) : (
                // One lesson per card: no nested list, so each step is one list item.
                <StepCard step={topic.steps[0]!} path={path} lang={lang} grouped={false} />
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function StepCard({
  step,
  path,
  lang,
  grouped,
}: {
  step: LearningPath['steps'][number] & { index: number };
  path: LearningPath;
  lang: Lang;
  grouped: boolean;
}) {
  const text = uiText[lang].learn;
  const lessonTitle = lang === 'es' ? (step.lesson.titleEs ?? step.lesson.title) : step.lesson.title;
  const note = lang === 'es' ? (path.es?.notes?.[step.lesson.slug] ?? step.note) : step.note;
  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <LevelBadge level={step.lesson.level} lang={lang} />
        <span>{grouped ? text.minutes(step.lesson.estimatedMinutes) : text.step(step.index + 1, step.lesson.estimatedMinutes)}</span>
        {step.lesson.hasWidget ? <AnimatedMark lang={lang} /> : null}
        {lang === 'es' && !step.lesson.titleEs ? <EnglishOnly label={text.englishOnly} /> : null}
      </p>
      <Link href={`/learn/lessons/${step.lesson.slug}`} className="link mt-1 font-medium">
        {lessonTitle}
      </Link>
      {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
      <p className="mt-auto pt-2">
        <ProgressPill status={step.lesson.progress} lang={lang} />
      </p>
    </>
  );
}

function AnimatedMark({ lang }: { lang: Lang }) {
  const label = lang === 'es' ? 'Con figuras interactivas' : 'With interactive figures';
  return (
    <span className="inline-flex items-center gap-1 text-xs" title={label}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M4.6 3.6 8.4 6 4.6 8.4z" fill="currentColor" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
