import type { Metadata } from 'next';
import Link from 'next/link';
import { PathForm } from '@/components/learn/path-form';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { listLessons } from '@/server/repos/lessons';

export const metadata: Metadata = { title: 'New learning path' };

export default async function NewPathPage() {
  const context = await requireContext();
  const workspace = context.active;
  const lessons = workspace?.canCurate
    ? await asUser(context.user.id, (db) => listLessons(db, workspace.workspaceId), { readOnly: true })
    : [];

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        / <span>New learning path</span>
      </nav>
      <h1 className="mt-3 text-2xl font-semibold">New learning path</h1>
      {workspace?.canCurate ? (
        <>
          <p className="mt-1 text-muted">An ordered list of lessons for a purpose, such as onboarding. It is created in {workspace.name}.</p>
          <div className="mt-6">
            <PathForm lessons={lessons.map((l) => ({ id: l.id, title: l.title, guestShared: l.access === 'guest_shared' }))} />
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="Only curators can add learning paths">
            In this workspace, the principal investigator and members they designate curate learning content.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
