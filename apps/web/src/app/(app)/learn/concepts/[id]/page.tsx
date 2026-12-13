import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { accessLevelLabels, entityTypeLabels, learnEntityTypes, type LearnEntityType } from '@research-atlas/domain';
import { ConceptForm } from '@/components/learn/concept-form';
import { LinkEditor } from '@/components/learn/link-editor';
import { ReviewNote, Tag } from '@/components/ui/status';
import { formatTimestamp } from '@/lib/format';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getConcept, listConceptTitles } from '@/server/repos/authoring';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  const context = await requireContext();
  const workspace = context.active;
  if (!workspace || !UUID.test(id)) return null;
  return asUser(
    context.user.id,
    async (db) => {
      const concept = await getConcept(db, workspace.workspaceId, id.toLowerCase());
      if (!concept) return null;
      const titles = workspace.canCurate ? await listConceptTitles(db, workspace.workspaceId) : [];
      return { concept, titles, canCurate: workspace.canCurate };
    },
    { readOnly: true },
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const loaded = await load((await params).id);
  return { title: loaded?.concept.title ?? 'Concept not found' };
}

export default async function ConceptPage({ params }: { params: Params }) {
  const loaded = await load((await params).id);
  if (!loaded) notFound();
  const { concept, titles, canCurate } = loaded;
  const editable = canCurate && (learnEntityTypes as readonly string[]).includes(concept.type);

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        / <span>{concept.title}</span>
      </nav>
      <header className="mt-3">
        <h1 className="text-2xl font-semibold">{concept.title}</h1>
        <p className="mt-1 text-sm text-muted">
          {entityTypeLabels[concept.type] ?? concept.type}, version {concept.version}. Shared with:{' '}
          {accessLevelLabels[concept.access].toLowerCase()}.{concept.isDemo ? ' Synthetic demo record.' : ''}
        </p>
        <p className="mt-1" data-testid="concept-review">
          <ReviewNote status={concept.reviewStatus} reviewedAt={concept.reviewedAt} reviewedByName={concept.reviewedByName} />
        </p>
        <p className="mt-2 text-sm">
          <Link href={`/learn?focus=${concept.id}`} className="link">
            Show on the concept map
          </Link>
        </p>
      </header>

      {editable ? (
        <section className="mt-8" aria-labelledby="edit-heading">
          <h2 id="edit-heading" className="text-lg font-semibold">
            Edit concept
          </h2>
          {concept.reviewStatus === 'reviewed' ? (
            <p className="mt-2 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
              This concept is reviewed. Saving a change returns it to draft so that it is reviewed again.
            </p>
          ) : null}
          <div className="mt-4">
            <ConceptForm
              concept={{
                id: concept.id,
                version: concept.version,
                type: concept.type as LearnEntityType,
                title: concept.title,
                summary: concept.summary,
                tags: concept.tags,
                access: concept.access,
                canDelete: concept.lessons.length === 0 && concept.reviewStatus !== 'reviewed',
              }}
            />
          </div>
        </section>
      ) : (
        <section className="mt-6">
          <p>{concept.summary}</p>
          {concept.tags.length ? (
            <p className="mt-3 flex flex-wrap gap-1.5">
              {concept.tags.map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </p>
          ) : null}
        </section>
      )}

      {concept.lessons.length > 0 || editable ? (
        <section className="mt-8" aria-labelledby="lessons-heading">
          <h2 id="lessons-heading" className="text-lg font-semibold">
            Lessons that teach it
          </h2>
          {concept.lessons.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {concept.lessons.map((lesson) => (
                <li key={lesson.slug}>
                  <Link href={`/learn/lessons/${lesson.slug}`} className="link">
                    {lesson.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No lesson teaches this concept yet.</p>
          )}
          {editable ? (
            <Link href={`/learn/concepts/${concept.id}/lessons/new`} className="btn mt-3">
              Add a lesson for this concept
            </Link>
          ) : null}
        </section>
      ) : null}

      <section className="mt-8" aria-labelledby="links-heading">
        <h2 id="links-heading" className="text-lg font-semibold">
          Links
        </h2>
        <div className="mt-3">
          <LinkEditor
            concept={{ id: concept.id, title: concept.title }}
            links={concept.links}
            candidates={titles.filter((candidate) => candidate.id !== concept.id)}
            canEdit={editable}
          />
        </div>
      </section>

      {concept.versions.length > 0 ? (
        <section className="mt-6" aria-labelledby="history-heading" data-testid="concept-history">
          <h2 id="history-heading" className="text-lg font-semibold">
            Edit history
          </h2>
          <ol className="mt-2 space-y-2 text-sm">
            {concept.versions.map((version) => (
              <li key={version.version}>
                Version {version.version}: {version.title}
                {version.editedByName ? `, by ${version.editedByName}` : ''},{' '}
                <time dateTime={version.createdAt}>{formatTimestamp(version.createdAt)}</time>
                {version.changeNote ? <span className="block text-muted">Note: {version.changeNote}</span> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
