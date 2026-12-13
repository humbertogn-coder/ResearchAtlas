import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LessonForm } from '@/components/learn/lesson-form';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getConcept } from '@/server/repos/authoring';

export const metadata: Metadata = { title: 'Add a lesson' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function NewLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await requireContext();
  const workspace = context.active;
  const { id } = await params;
  if (!workspace || !UUID.test(id)) notFound();
  const concept = await asUser(context.user.id, (db) => getConcept(db, workspace.workspaceId, id.toLowerCase()), { readOnly: true });
  if (!concept) notFound();

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        /{' '}
        <Link href={`/learn/concepts/${concept.id}`} className="link">
          {concept.title}
        </Link>{' '}
        / <span>Add a lesson</span>
      </nav>
      <h1 className="mt-3 text-2xl font-semibold">Add a lesson</h1>
      {workspace.canCurate ? (
        <>
          <p className="mt-1 text-muted">This lesson will teach {concept.title}.</p>
          <div className="mt-6">
            <LessonForm concept={{ id: concept.id, title: concept.title, sharedWithGuests: concept.access === 'guest_shared' }} />
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="Only curators can add lessons">
            In this workspace, the principal investigator and members they designate write the learning content.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
