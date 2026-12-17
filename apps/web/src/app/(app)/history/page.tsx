import type { Metadata } from 'next';
import Link from 'next/link';
import {
  countWorksByYear,
  formatPublicationDate,
  groupRelationLabels,
  isFullMember,
  publicationTypeLabels,
} from '@research-atlas/domain';
import { DemoNotice, EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getCatalogCoverage, listPublications, type PublicationAuthor } from '@/server/repos/publications';

export const metadata: Metadata = { title: 'History' };

const PAGE_SIZE = 200;

function authorLine(authors: PublicationAuthor[]): string {
  const names = authors.map((author) => author.name);
  return names.length <= 4 ? names.join(', ') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

export default async function HistoryPage() {
  const context = await requireContext();
  const workspace = context.active;

  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">History</h1>
        <div className="mt-6">
          <EmptyState title="You are not a member of any workspace" />
        </div>
      </div>
    );
  }

  const { list, coverage } = await asUser(
    context.user.id,
    async (db) => ({
      list: await listPublications(db, workspace.workspaceId, { limit: PAGE_SIZE, offset: 0 }),
      coverage: await getCatalogCoverage(db, workspace.workspaceId),
    }),
    { readOnly: true },
  );
  const byYear = countWorksByYear(coverage.years);
  const most = Math.max(1, ...byYear.map((entry) => entry.count));
  const versions = coverage.records - coverage.works;
  const titles = new Map(list.publications.map((publication) => [publication.id, publication.title]));

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold">History</h1>
      <p className="mt-2 max-w-[70ch] text-lg text-muted">
        The publication record of {workspace.name}: what was published, when, where and by whom.
      </p>
      {workspace.isDemo ? (
        <div className="mt-4 max-w-[70ch]">
          <DemoNotice>
            Every record below is invented: titles, authors, venues and identifiers. None of them is a real publication.
          </DemoNotice>
        </div>
      ) : null}

      {coverage.records === 0 ? (
        <div className="mt-8 max-w-2xl">
          <EmptyState title={isFullMember(workspace.role) ? 'No publications have been recorded yet' : 'No publications are shared with guests'}>
            {isFullMember(workspace.role)
              ? 'An administrator loads records from a metadata file with "npm run publications:import". Importing from open metadata is planned.'
              : 'The catalog of this workspace is visible to its members.'}
          </EmptyState>
        </div>
      ) : (
        <>
          <section aria-labelledby="coverage-heading" className="mt-8 max-w-[70ch]">
            <h2 id="coverage-heading" className="text-xl font-semibold">
              What this catalog holds
            </h2>
            <p className="mt-2" data-testid="catalog-coverage">
              {coverage.records} records describing {coverage.works} works.{' '}
              {versions > 0
                ? `${versions} ${versions === 1 ? 'record is an earlier version' : 'records are earlier versions'} of a published work and ${versions === 1 ? 'is' : 'are'} counted with it. `
                : ''}
              {coverage.withDoi} of {coverage.records} records have a DOI. For {coverage.unverifiedRelation} of them nobody has
              recorded yet how the work relates to the group.
            </p>
            <p className="mt-2 text-muted">
              The catalog holds bibliographic data only. It is not known to be complete, a count of publications says nothing
              about their quality, and an author list is not a member list: appearing as a coauthor does not show that someone
              belonged to the group or what they did.
            </p>
          </section>

          <section aria-labelledby="timeline-heading" className="mt-10">
            <h2 id="timeline-heading" className="text-xl font-semibold">
              Works per year
            </h2>
            <table className="mt-4 w-full max-w-2xl border-collapse" data-testid="works-per-year">
              <caption className="sr-only">Number of works per year. Earlier versions of a work are not counted.</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Works</th>
                </tr>
              </thead>
              <tbody>
                {byYear.map((entry) => (
                  <tr key={entry.year}>
                    <th scope="row" className="w-16 py-1 pr-3 text-left font-normal tabular-nums text-muted">
                      {entry.year}
                    </th>
                    <td className="py-1">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="block h-2.5 rounded-r bg-accent"
                          style={{ width: `${(entry.count / most) * 85}%`, minWidth: entry.count > 0 ? '4px' : 0 }}
                        />
                        <span className={`tabular-nums ${entry.count === 0 ? 'text-muted' : ''}`}>{entry.count}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="catalog-heading" className="mt-10">
            <h2 id="catalog-heading" className="text-xl font-semibold">
              Catalog
            </h2>
            {list.total > list.publications.length ? (
              <p className="mt-2 text-sm text-muted">
                Showing the newest {list.publications.length} of {list.total} records.
              </p>
            ) : null}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-left" data-testid="publication-list">
                <caption className="sr-only">Publications of {workspace.name}, newest first</caption>
                <thead>
                  <tr className="border-b border-line-strong text-sm text-muted">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Date
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Publication
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Kind
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Relation to the group
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.publications.map((publication) => (
                    <tr key={publication.id} className="border-b border-line align-top">
                      <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                        {formatPublicationDate(publication.publishedOn, publication.datePrecision)}
                      </td>
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <Link href={`/history/publications/${publication.id}`} className="link font-medium">
                          {publication.title}
                        </Link>
                        {publication.authors.length > 0 ? (
                          <span className="mt-0.5 block text-sm text-muted">{authorLine(publication.authors)}</span>
                        ) : null}
                        {publication.venue ? <span className="block text-sm text-muted">{publication.venue}</span> : null}
                        {publication.doi && !workspace.isDemo ? (
                          <span className="block text-sm text-muted">
                            DOI{' '}
                            <a href={`https://doi.org/${publication.doi}`} className="link font-mono text-[0.85rem]" rel="noreferrer noopener">
                              {publication.doi}
                            </a>
                          </span>
                        ) : null}
                        {publication.versionOf ? (
                          <span className="mt-1 block text-sm">
                            Earlier version of{' '}
                            {titles.has(publication.versionOf) ? `“${titles.get(publication.versionOf)}”` : 'a published work'}; not
                            counted separately.
                          </span>
                        ) : null}
                      </th>
                      <td className="py-3 pr-4">{publicationTypeLabels[publication.type]}</td>
                      <td className={`py-3 ${publication.groupRelation === 'unverified' ? 'text-muted' : ''}`}>
                        {groupRelationLabels[publication.groupRelation]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="history-not-built" className="mt-10 max-w-2xl">
        <h2 id="history-not-built" className="text-lg font-semibold">
          Not built yet
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
          <li>Importing records from open metadata (OpenAlex, Crossref), with source snapshots. A metadata file can be imported from the command line</li>
          <li>Finding and resolving duplicate records</li>
          <li>Adding and correcting records in the app, and reviewing them</li>
          <li>Full text, extracted claims, methods and curated lineages</li>
        </ul>
      </section>
    </div>
  );
}
