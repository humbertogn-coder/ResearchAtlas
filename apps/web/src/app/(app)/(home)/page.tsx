import type { Metadata } from 'next';
import Link from 'next/link';
import { summarizePathProgress, workspaceRoleLabels, type WorkspaceRole } from '@research-atlas/domain';
import { DemoNotice, EmptyState } from '@/components/ui/status';
import { plannedModules } from '@/lib/modules';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { listPaths } from '@/server/repos/lessons';
import { getReviewSummary } from '@/server/repos/reviews';
import { listProjects } from '@/server/repos/workspace';

export const metadata: Metadata = { title: 'Home' };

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
  const workspace = context.active;

  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">Welcome, {context.user.displayName}</h1>
        <div className="mt-6">
          <EmptyState title="You are not a member of a workspace yet">
            Ask the owner of your research group&apos;s workspace to add you. Nothing is visible until then.
          </EmptyState>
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
          Signed in as {context.user.displayName}, {workspaceRoleLabels[workspace.role].toLowerCase()}
          {workspace.discipline ? ` in ${workspace.discipline.toLowerCase()}` : ''}.
        </p>
      </header>

      {workspace.isDemo ? (
        <div className="mt-5">
          <DemoNotice />
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="learning-heading">
          <h2 id="learning-heading" className="text-lg font-semibold">
            Continue learning
          </h2>
          {path && summary ? (
            <div className="panel mt-3 p-5">
              <p className="font-medium">{path.title}</p>
              <p className="mt-1 text-sm text-muted">
                {summary.completed} of {summary.total} {summary.total === 1 ? 'lesson' : 'lessons'} completed
              </p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-sunken"
                role="progressbar"
                aria-label={`Progress in ${path.title}`}
                aria-valuemin={0}
                aria-valuemax={summary.total}
                aria-valuenow={summary.completed}
              >
                <div className="h-full bg-accent" style={{ width: `${(summary.completed / summary.total) * 100}%` }} />
              </div>
              {next ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <div className="min-w-0">
                    <p className="text-sm text-muted">Next lesson</p>
                    <p className="font-medium">{next.lesson.title}</p>
                    <p className="text-sm text-muted">About {next.lesson.estimatedMinutes} minutes</p>
                  </div>
                  <Link href={`/learn/lessons/${next.lesson.slug}`} className="btn btn-primary">
                    {next.lesson.progress === 'in_progress' ? 'Resume lesson' : 'Start lesson'}
                  </Link>
                </div>
              ) : (
                <p className="mt-5 border-t border-line pt-4 text-sm">
                  You have completed every lesson on this path.{' '}
                  <Link href="/learn" className="link">
                    Explore the concept map
                  </Link>
                </p>
              )}
            </div>
          ) : (
            <div className="mt-3">
              <EmptyState title="No learning path is shared with you here">
                <Link href="/learn" className="link">
                  Open Learn
                </Link>{' '}
                to see the concepts and lessons you can access.
              </EmptyState>
            </div>
          )}

          <h2 id="projects-heading" className="mt-10 text-lg font-semibold">
            Your projects
          </h2>
          {projects.length > 0 ? (
            <ul className="panel mt-3 divide-y divide-line" aria-labelledby="projects-heading">
              {projects.map((project) => (
                <li key={project.id} className="px-5 py-4">
                  <p className="font-medium">{project.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {PROJECT_STATUS[project.status] ?? project.status}
                    {', '}
                    {project.visibility === 'restricted' ? 'restricted to project members' : 'visible to workspace members'}
                    {project.myRole ? `, you are ${project.myRole}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <EmptyState title="No projects are visible to you in this workspace" />
            </div>
          )}
          <p className="mt-2 text-sm text-muted">
            Project pages are not built yet. This list only shows which projects your account can see.
          </p>
        </section>

        <aside className="space-y-8">
          {review ? (
            <section aria-labelledby="reviews-heading" data-testid="reviews-needed">
              <h2 id="reviews-heading" className="text-lg font-semibold">
                Reviews needed
              </h2>
              <p className="mt-3 text-[0.95rem] text-muted">
                {review.awaiting === 0
                  ? 'Nothing is waiting for review.'
                  : `${review.awaiting} ${review.awaiting === 1 ? 'record is' : 'records are'} waiting for review: lessons, concepts and the links between them.`}
              </p>
              <Link href="/learn/review" className="btn mt-3">
                Open the review queue
              </Link>
            </section>
          ) : null}

          <section aria-labelledby="visibility-heading">
            <h2 id="visibility-heading" className="text-lg font-semibold">
              What you can see here
            </h2>
            <p className="mt-3 text-[0.95rem] text-muted">{VISIBILITY_NOTES[workspace.role]}</p>
          </section>

          <section aria-labelledby="roadmap-heading">
            <h2 id="roadmap-heading" className="text-lg font-semibold">
              Not built yet
            </h2>
            <ul className="mt-3 space-y-2 text-[0.95rem]">
              {plannedModules.map((module) => (
                <li key={module.key} className="flex justify-between gap-3">
                  <Link href={module.href} className="link">
                    {module.label}
                  </Link>
                  <span className="text-muted">Phase {module.phase}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
