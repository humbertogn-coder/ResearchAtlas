import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { formatPublicationDate, groupRelationLabels, publicationTypeLabels, reviewStatusLabels } from '@research-atlas/domain';
import { DemoNotice } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getPublication } from '@/server/repos/publications';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const load = cache(async (id: string) => {
  const context = await requireContext();
  const workspace = context.active;
  if (!workspace || !UUID.test(id)) return null;
  return asUser(context.user.id, (db) => getPublication(db, workspace.workspaceId, id.toLowerCase()), { readOnly: true });
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const publication = await load((await params).id);
  return { title: publication?.title ?? 'Publication not found' };
}

const SOURCE_LABELS: Record<string, string> = {
  synthetic: 'Synthetic demo record',
  manual: 'Entered by hand',
  openalex: 'OpenAlex',
  crossref: 'Crossref',
  bibtex: 'BibTeX file',
  file: 'Imported from a metadata file',
};

export default async function PublicationPage({ params }: { params: Promise<{ id: string }> }) {
  const publication = await load((await params).id);
  if (!publication) notFound();

  return (
    <article className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/history" className="link">
          History
        </Link>{' '}
        / <span>Publication</span>
      </nav>
      <h1 className="mt-3 font-serif text-[1.9rem] leading-tight font-semibold">{publication.title}</h1>
      <p className="mt-2 text-muted">
        {publicationTypeLabels[publication.type]}, {formatPublicationDate(publication.publishedOn, publication.datePrecision)}
        {publication.venue ? `. ${publication.venue}` : ''}
      </p>
      {publication.isDemo ? (
        <div className="mt-4">
          <DemoNotice>This record is invented. It does not describe a real publication.</DemoNotice>
        </div>
      ) : null}

      {publication.publishedVersion ? (
        <p className="mt-4 rounded-md border border-line bg-surface px-4 py-3">
          This is an earlier version of{' '}
          <Link href={`/history/publications/${publication.publishedVersion.id}`} className="link">
            {publication.publishedVersion.title}
          </Link>{' '}
          ({publicationTypeLabels[publication.publishedVersion.type].toLowerCase()}). The two records are one work and are
          counted once.
        </p>
      ) : null}

      <section aria-labelledby="authors-heading" className="mt-8">
        <h2 id="authors-heading" className="text-xl font-semibold">
          Authors
        </h2>
        <p className="mt-1 text-sm text-muted">
          In the order printed on the publication, with the affiliation given there. This is not a statement about who was a
          member of the group or what each person did.
        </p>
        {publication.authors.length === 0 ? (
          <p className="mt-3 text-muted" data-testid="publication-authors-missing">
            No author list has been recorded for this publication yet.
          </p>
        ) : (
          <ol className="mt-3 space-y-2" data-testid="publication-authors">
            {publication.authors.map((author) => (
              <li key={author.position}>
                <span className="font-medium">{author.name}</span>
                {author.affiliation ? <span className="block text-sm text-muted">{author.affiliation}</span> : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="record-heading" className="mt-8">
        <h2 id="record-heading" className="text-xl font-semibold">
          Record
        </h2>
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-[14rem_1fr]">
          <dt className="text-muted">DOI</dt>
          <dd>
            {publication.doi ? (
              publication.isDemo ? (
                <>
                  <span className="font-mono text-[0.9rem] break-all">{publication.doi}</span>
                  <span className="block text-sm text-muted">Synthetic identifier; it does not resolve to an article.</span>
                </>
              ) : (
                <a href={`https://doi.org/${publication.doi}`} className="link font-mono text-[0.9rem] break-all" rel="noreferrer noopener">
                  {publication.doi}
                </a>
              )
            ) : (
              <span className="text-muted">None recorded</span>
            )}
          </dd>
          <dt className="text-muted">Relation to the group</dt>
          <dd>
            {groupRelationLabels[publication.groupRelation]}
            {publication.groupRelation === 'unverified' ? (
              <span className="block text-sm text-muted">Nobody has recorded this yet. It is never inferred from the author list.</span>
            ) : null}
          </dd>
          <dt className="text-muted">Date precision</dt>
          <dd>Known to the {publication.datePrecision}</dd>
          <dt className="text-muted">Source of the record</dt>
          <dd>
            {SOURCE_LABELS[publication.source] ?? publication.source}
            {publication.sourceNote ? <span className="block text-sm text-muted">{publication.sourceNote}</span> : null}
          </dd>
          <dt className="text-muted">Review</dt>
          <dd>{reviewStatusLabels[publication.reviewStatus]}</dd>
        </dl>
      </section>

      {publication.earlierVersions.length > 0 ? (
        <section aria-labelledby="versions-heading" className="mt-8">
          <h2 id="versions-heading" className="text-xl font-semibold">
            Earlier versions
          </h2>
          <ul className="mt-3 space-y-2">
            {publication.earlierVersions.map((version) => (
              <li key={version.id}>
                <Link href={`/history/publications/${version.id}`} className="link">
                  {version.title}
                </Link>
                <span className="block text-sm text-muted">
                  {publicationTypeLabels[version.type]}, {formatPublicationDate(version.publishedOn, version.datePrecision)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="coverage-heading" className="mt-8">
        <h2 id="coverage-heading" className="text-xl font-semibold">
          Extraction coverage
        </h2>
        <p className="mt-2 text-muted">
          None. Only the bibliographic record above is stored. No full text has been read and no claims, methods or results
          have been extracted for this publication.
        </p>
      </section>
    </article>
  );
}
