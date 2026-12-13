import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LessonForm } from '@/components/learn/lesson-form';
import { EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { getConcept } from '@/server/repos/authoring';
import { isLessonInPath } from '@/server/repos/lesson-authoring';
import { getLesson } from '@/server/repos/lessons';

export const metadata: Metadata = { title: 'Edit lesson' };

const SLUG = /^[a-z0-9][a-z0-9-]{1,80}$/;

export default async function EditLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const context = await requireContext();
  const workspace = context.active;
  const { slug } = await params;
  if (!workspace || !SLUG.test(slug)) notFound();

  const loaded = await asUser(
    context.user.id,
    async (db) => {
      const lesson = await getLesson(db, workspace.workspaceId, { slug });
      if (!lesson) return null;
      const concept = await getConcept(db, workspace.workspaceId, lesson.concept.id);
      const inPath = await isLessonInPath(db, workspace.workspaceId, lesson.id);
      return { lesson, conceptShared: concept?.access === 'guest_shared', inPath };
    },
    { readOnly: true },
  );
  if (!loaded) notFound();
  const { lesson, conceptShared, inPath } = loaded;

  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/learn" className="link">
          Learn
        </Link>{' '}
        /{' '}
        <Link href={`/learn/lessons/${lesson.slug}`} className="link">
          {lesson.title}
        </Link>{' '}
        / <span>Edit</span>
      </nav>
      <h1 className="mt-3 text-2xl font-semibold">Edit lesson</h1>
      {workspace.canCurate ? (
        <>
          <p className="mt-1 text-muted">
            You are editing version {lesson.version} of &ldquo;{lesson.title}&rdquo;, which teaches {lesson.concept.title}.
          </p>
          <div className="mt-6">
            <LessonForm
              concept={{ id: lesson.concept.id, title: lesson.concept.title, sharedWithGuests: conceptShared }}
              lesson={{
                id: lesson.id,
                slug: lesson.slug,
                version: lesson.version,
                title: lesson.title,
                summary: lesson.summary,
                level: lesson.level,
                estimatedMinutes: lesson.estimatedMinutes,
                widgetKey: lesson.widgetKey,
                sharedWithGuests: lesson.access === 'guest_shared',
                license: lesson.contentLicense,
                body: lesson.body,
                canDelete: !inPath && lesson.reviewStatus !== 'reviewed',
              }}
            />
          </div>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState title="Only curators can edit lessons">
            In this workspace, the principal investigator and members they designate write the learning content.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
