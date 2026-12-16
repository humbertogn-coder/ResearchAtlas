import type { Metadata } from 'next';
import Link from 'next/link';
import { summarizePathProgress, workspaceRoleLabels, type Lang, type WorkspaceRole } from '@research-atlas/domain';
import { DemoNotice, EmptyState } from '@/components/ui/status';
import { plannedModules } from '@/lib/modules';
import { uiText } from '@/lib/ui-text';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getLang } from '@/server/lang';
import { listPaths } from '@/server/repos/lessons';
import { getReviewSummary } from '@/server/repos/reviews';
import { listProjects } from '@/server/repos/workspace';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLang()) === 'es' ? 'Inicio' : 'Home' };
}

const VISIBILITY_NOTES_ES: Record<WorkspaceRole, string> = {
  owner:
    'Como propietario administras este espacio de trabajo. Ves todo lo compartido con sus miembros. Los proyectos restringidos quedan limitados a sus propios miembros, y nadie puede ver el avance de aprendizaje de otra persona.',
  admin:
    'Como administrador ayudas a llevar este espacio de trabajo. Ves todo lo compartido con sus miembros. Los proyectos restringidos quedan limitados a sus propios miembros, y nadie puede ver el avance de aprendizaje de otra persona.',
  pi: 'Como investigador principal ves todo lo compartido con los miembros del espacio y revisas su contenido de aprendizaje. Los proyectos restringidos quedan limitados a sus propios miembros, y no puedes ver el avance de aprendizaje de nadie más.',
  member:
    'Como miembro ves todo lo compartido con el espacio de trabajo y los proyectos a los que perteneces. Tu avance de aprendizaje solo lo ves tú.',
  guest:
    'Como invitado ves solo lo que este espacio ha compartido de forma explícita con invitados. Los proyectos y la mayor parte del material de aprendizaje están ocultos.',
};

const ROLE_ES: Record<WorkspaceRole, string> = { owner: 'propietario', admin: 'administrador', pi: 'investigador principal', member: 'miembro', guest: 'invitado' };

const T = {
  en: {
    welcome: (name: string) => `Welcome, ${name}`,
    noWorkspace: 'You are not a member of a workspace yet',
    noWorkspaceHelp: 'Ask the owner of your research group’s workspace to add you. Nothing is visible until then.',
    signedIn: (name: string, role: string, discipline: string | null) =>
      `Signed in as ${name}, ${role}${discipline ? ` in ${discipline.toLowerCase()}` : ''}.`,
    continue: 'Continue learning',
    completed: (done: number, total: number) => `${done} of ${total} ${total === 1 ? 'lesson' : 'lessons'} completed`,
    progressIn: (title: string) => `Progress in ${title}`,
    next: 'Next lesson',
    about: (minutes: number) => `About ${minutes} minutes`,
    resume: 'Resume lesson',
    start: 'Start lesson',
    allDone: 'You have completed every lesson on this path.',
    explore: 'Explore the concept map',
    noPath: 'No learning path is shared with you here',
    openLearn: 'Open Learn',
    openLearnRest: 'to see the concepts and lessons you can access.',
  },
  es: {
    welcome: (name: string) => `Hola, ${name}`,
    noWorkspace: 'Todavía no eres miembro de un espacio de trabajo',
    noWorkspaceHelp: 'Pide al propietario del espacio de tu grupo de investigación que te agregue. Hasta entonces no se ve nada.',
    signedIn: (name: string, role: string, discipline: string | null) =>
      `Sesión iniciada como ${name}, ${role}${discipline ? ` en ${discipline.toLowerCase()}` : ''}.`,
    continue: 'Sigue aprendiendo',
    completed: (done: number, total: number) => `${done} de ${total} ${total === 1 ? 'lección completada' : 'lecciones completadas'}`,
    progressIn: (title: string) => `Avance en ${title}`,
    next: 'Siguiente lección',
    about: (minutes: number) => `Unos ${minutes} minutos`,
    resume: 'Continuar la lección',
    start: 'Empezar la lección',
    allDone: 'Completaste todas las lecciones de esta ruta.',
    explore: 'Explora el mapa de conceptos',
    noPath: 'No hay rutas de aprendizaje compartidas contigo aquí',
    openLearn: 'Abre Aprender',
    openLearnRest: 'para ver los conceptos y lecciones a los que tienes acceso.',
  },
} satisfies Record<Lang, unknown>;

const VISIBILITY_NOTES: Record<WorkspaceRole, string> = {
  owner:
    'As owner you manage this workspace. You see everything shared with workspace members. Restricted projects stay limited to their own members, and nobody can see another person’s learning progress.',
  admin:
    'As admin you help run this workspace. You see everything shared with workspace members. Restricted projects stay limited to their own members, and nobody can see another person’s learning progress.',
  pi: 'As principal investigator you see everything shared with workspace members and you review its learning content. Restricted projects stay limited to their own members, and you cannot see anyone else’s learning progress.',
  member:
    'As a member you see everything shared with the workspace and the projects you belong to. Your learning progress is visible only to you.',
  guest:
    'As a guest you see only what this workspace has explicitly shared with guests. Projects and most learning material are hidden.',
};

const PROJECT_STATUS_ES: Record<string, string> = {
  planned: 'Planeado',
  active: 'Activo',
  blocked: 'Bloqueado',
  awaiting_review: 'En espera de revisión',
  accepted: 'Aceptado',
  archived: 'Archivado',
};

const PROJECT_STATUS: Record<string, string> = {
  planned: 'Planned',
  active: 'Active',
  blocked: 'Blocked',
  awaiting_review: 'Awaiting review',
  accepted: 'Accepted',
  archived: 'Archived',
};

export default async function HomePage() {
  const context = await requireContext();
  const lang = await getLang();
  const t = T[lang];
  const workspace = context.active;

  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">{t.welcome(context.user.displayName)}</h1>
        <div className="mt-6">
          <EmptyState title={t.noWorkspace}>{t.noWorkspaceHelp}</EmptyState>
        </div>
      </div>
    );
  }

  const { paths, projects, review } = await asUser(
    context.user.id,
    async (db) => ({
      paths: await listPaths(db, workspace.workspaceId),
      projects: await listProjects(db, workspace.workspaceId),
      review: workspace.canReview ? await getReviewSummary(db, workspace.workspaceId) : null,
    }),
    { readOnly: true },
  );

  const path = paths.find((p) => p.steps.length > 0) ?? null;
  const summary = path ? summarizePathProgress(path.steps.map((step) => step.lesson.progress)) : null;
  const next = path && summary && summary.nextIndex !== null ? path.steps[summary.nextIndex] : null;

  return (
    <div className="max-w-5xl">
      <header>
        <h1 className="text-2xl font-semibold">{workspace.name}</h1>
        <p className="mt-1 text-muted">
          {t.signedIn(
            context.user.displayName,
            lang === 'es' ? ROLE_ES[workspace.role] : workspaceRoleLabels[workspace.role].toLowerCase(),
            workspace.discipline,
          )}
        </p>
      </header>

      {workspace.isDemo ? (
        <div className="mt-5">
          <DemoNotice lang={lang}>
            {lang === 'es' ? 'Las personas, los proyectos y los registros de este espacio de trabajo son inventados.' : undefined}
          </DemoNotice>
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="learning-heading">
          <h2 id="learning-heading" className="text-lg font-semibold">
            {t.continue}
          </h2>
          {path && summary ? (
            <div className="panel mt-3 p-5">
              <p className="font-medium">{lang === 'es' ? (path.es?.title ?? path.title) : path.title}</p>
              <p className="mt-1 text-sm text-muted">{t.completed(summary.completed, summary.total)}</p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-sunken"
                role="progressbar"
                aria-label={t.progressIn(lang === 'es' ? (path.es?.title ?? path.title) : path.title)}
                aria-valuemin={0}
                aria-valuemax={summary.total}
                aria-valuenow={summary.completed}
              >
                <div className="h-full bg-accent" style={{ width: `${(summary.completed / summary.total) * 100}%` }} />
              </div>
              {next ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <div className="min-w-0">
                    <p className="text-sm text-muted">{t.next}</p>
                    <p className="font-medium">{lang === 'es' ? (next.lesson.titleEs ?? next.lesson.title) : next.lesson.title}</p>
                    <p className="text-sm text-muted">{t.about(next.lesson.estimatedMinutes)}</p>
                  </div>
                  <Link href={`/learn/lessons/${next.lesson.slug}`} className="btn btn-primary">
                    {next.lesson.progress === 'in_progress' ? t.resume : t.start}
                  </Link>
                </div>
              ) : (
                <p className="mt-5 border-t border-line pt-4 text-sm">
                  {t.allDone}{' '}
                  <Link href="/learn" className="link">
                    {t.explore}
                  </Link>
                </p>
              )}
            </div>
          ) : (
            <div className="mt-3">
              <EmptyState title={t.noPath}>
                <Link href="/learn" className="link">
                  {t.openLearn}
                </Link>{' '}
                {t.openLearnRest}
              </EmptyState>
            </div>
          )}

          <h2 id="projects-heading" className="mt-10 text-lg font-semibold">
            {lang === 'es' ? 'Tus proyectos' : 'Your projects'}
          </h2>
          {projects.length > 0 ? (
            <ul className="panel mt-3 divide-y divide-line" aria-labelledby="projects-heading">
              {projects.map((project) => (
                <li key={project.id} className="px-5 py-4">
                  <p className="font-medium">{project.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {(lang === 'es' ? PROJECT_STATUS_ES : PROJECT_STATUS)[project.status] ?? project.status}
                    {', '}
                    {lang === 'es'
                      ? project.visibility === 'restricted'
                        ? 'restringido a los miembros del proyecto'
                        : 'visible para los miembros del espacio'
                      : project.visibility === 'restricted'
                        ? 'restricted to project members'
                        : 'visible to workspace members'}
                    {project.myRole ? (lang === 'es' ? `, tu papel: ${project.myRole}` : `, you are ${project.myRole}`) : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <EmptyState
                title={lang === 'es' ? 'No hay proyectos visibles para ti en este espacio de trabajo' : 'No projects are visible to you in this workspace'}
              />
            </div>
          )}
          <p className="mt-2 text-sm text-muted">
            {lang === 'es'
              ? 'Las páginas de proyecto aún no están construidas. Esta lista solo muestra qué proyectos puede ver tu cuenta.'
              : 'Project pages are not built yet. This list only shows which projects your account can see.'}
          </p>
        </section>

        <aside className="space-y-8">
          {review ? (
            <section aria-labelledby="reviews-heading" data-testid="reviews-needed">
              <h2 id="reviews-heading" className="text-lg font-semibold">
                {lang === 'es' ? 'Revisiones pendientes' : 'Reviews needed'}
              </h2>
              <p className="mt-3 text-[0.95rem] text-muted">
                {lang === 'es'
                  ? review.awaiting === 0
                    ? 'No hay nada en espera de revisión.'
                    : `${review.awaiting} ${review.awaiting === 1 ? 'registro espera' : 'registros esperan'} revisión: lecciones, conceptos y los enlaces entre ellos.`
                  : review.awaiting === 0
                    ? 'Nothing is waiting for review.'
                    : `${review.awaiting} ${review.awaiting === 1 ? 'record is' : 'records are'} waiting for review: lessons, concepts and the links between them.`}
              </p>
              <Link href="/learn/review" className="btn mt-3">
                {lang === 'es' ? 'Abrir la cola de revisión' : 'Open the review queue'}
              </Link>
            </section>
          ) : null}

          <section aria-labelledby="visibility-heading">
            <h2 id="visibility-heading" className="text-lg font-semibold">
              {lang === 'es' ? 'Lo que puedes ver aquí' : 'What you can see here'}
            </h2>
            <p className="mt-3 text-[0.95rem] text-muted">
              {lang === 'es' ? VISIBILITY_NOTES_ES[workspace.role] : VISIBILITY_NOTES[workspace.role]}
            </p>
          </section>

          <section aria-labelledby="roadmap-heading">
            <h2 id="roadmap-heading" className="text-lg font-semibold">
              {lang === 'es' ? 'Aún sin construir' : 'Not built yet'}
            </h2>
            <ul className="mt-3 space-y-2 text-[0.95rem]">
              {plannedModules.map((module) => (
                <li key={module.key} className="flex justify-between gap-3">
                  <Link href={module.href} className="link">
                    {uiText[lang].shell.modules[module.key] ?? module.label}
                  </Link>
                  <span className="text-muted">
                    {lang === 'es' ? 'Fase' : 'Phase'} {module.phase}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
