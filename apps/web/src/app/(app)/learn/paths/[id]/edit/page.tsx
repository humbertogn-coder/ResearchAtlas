import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PathForm } from '@/components/learn/path-form';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { listLessons, listPaths } from '@/server/repos/lessons';

export const metadata: Metadata = { title: 'Edit learning path' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditPathPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await requireContext();
  const workspace = context.active;
  const { id } = await params;
  if (!workspace || !UUID.test(id)) notFound();

  const { paths, lessons } = await asUser(
    context.user.id,
    async (db) => ({
      paths: await listPaths(db, workspace.workspaceId),
      lessons: await listLessons(db, workspace.workspaceId),
    }),
    { readOnly: true },
  );
  const path = paths.find((p) => p.id === id.toLowerCase());
  if (!path) notFound();

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        / <span>{path.title}</span>
      </nav>
      <h1 className="mt-3 text-2xl font-semibold">Edit learning path</h1>
      {workspace.canCurate ? (
        <>
          <p className="mt-1 text-muted">Saving replaces the whole path. Learners&apos; progress on the lessons is not affected.</p>
          <div className="mt-6">
            <PathForm
              lessons={lessons.map((l) => ({ id: l.id, title: l.title, guestShared: l.access === 'guest_shared' }))}
              path={{
                id: path.id,
                version: path.version,
                title: path.title,
                description: path.description,
                guestShared: path.access === 'guest_shared',
                steps: path.steps.map((step) => ({ lessonId: step.lesson.id, note: step.note })),
              }}
            />
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="Only curators can edit learning paths">
            In this workspace, the principal investigator and members they designate curate learning content.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
