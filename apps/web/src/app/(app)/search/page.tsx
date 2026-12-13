import type { Metadata } from 'next';
import Link from 'next/link';
import { entityTypeLabels, searchQuerySchema } from '@research-atlas/domain';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { search } from '@/server/repos/workspace';

export const metadata: Metadata = { title: 'Search' };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const context = await requireContext();
  const raw = (await searchParams).q;
  const parsed = searchQuerySchema.safeParse({ q: Array.isArray(raw) ? raw[0] : raw });
  const workspace = context.active;

  const results =
    parsed.success && workspace
      ? await asUser(context.user.id, (db) => search(db, workspace.workspaceId, parsed.data.q, parsed.data.limit), {
          readOnly: true,
        })
      : [];

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Search</h1>
      <form action="/search" role="search" className="mt-4 flex gap-2">
        <label htmlFor="page-search" className="sr-only">
          Search concepts and lessons
        </label>
        <input
          id="page-search"
          name="q"
          type="search"
          defaultValue={parsed.success ? parsed.data.q : ''}
          minLength={2}
          maxLength={120}
          className="field"
          placeholder="For example: kinetic, DFT, shell"
        />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>
      <p className="mt-2 text-sm text-muted">
        Searches the concepts and lessons you can read in {workspace?.name ?? 'your workspace'}. Other workspaces are never
        included.
      </p>

      <div className="mt-6">
        {!parsed.success ? (
          <EmptyState title="Type at least two characters to search" />
        ) : results.length === 0 ? (
          <EmptyState title={`No results for “${parsed.data.q}”`}>
            Try a shorter or more general term. Results only include records shared with you.
          </EmptyState>
        ) : (
          <ul className="panel divide-y divide-line" aria-label="Search results">
            {results.map((result) => (
              <li key={`${result.kind}-${result.id}`} className="px-5 py-4">
                <p className="text-xs text-muted">
                  {result.kind === 'lesson' ? 'Lesson' : (entityTypeLabels[result.entityType] ?? 'Record')}
                </p>
                <Link
                  href={result.kind === 'lesson' ? `/learn/lessons/${result.slug}` : `/learn?focus=${result.id}`}
                  className="link font-medium"
                >
                  {result.title}
                </Link>
                <p className="mt-0.5 text-sm text-muted">{result.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
