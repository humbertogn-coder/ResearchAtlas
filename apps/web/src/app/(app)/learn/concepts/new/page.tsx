import type { Metadata } from 'next';
import Link from 'next/link';
import { ConceptForm } from '@/components/learn/concept-form';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';

export const metadata: Metadata = { title: 'Add a concept' };

export default async function NewConceptPage() {
  const context = await requireContext();
  const workspace = context.active;
  return (
    <div className="max-w-2xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        / <span>Add a concept</span>
      </nav>
      <h1 className="mt-3 text-2xl font-semibold">Add a concept</h1>
      {workspace?.canCurate ? (
        <>
          <p className="mt-1 text-muted">
            The concept is created as a draft in {workspace.name}. After saving you can link it to other concepts. A reviewer
            marks it as reviewed.
          </p>
          <div className="mt-6">
            <ConceptForm />
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="Only curators can add concepts">
            In this workspace, the principal investigator and members they designate curate the concept map.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
