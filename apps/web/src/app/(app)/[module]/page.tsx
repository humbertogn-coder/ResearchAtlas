import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { plannedModules } from '@/lib/modules';
import { requireContext } from '@/server/context';

type Params = Promise<{ module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { module: key } = await params;
  const info = plannedModules.find((m) => m.key === key);
  return { title: info ? `${info.label} (planned)` : 'Not found' };
}

/** Honest placeholder for modules that are on the roadmap but not built. */
export default async function PlannedModulePage({ params }: { params: Params }) {
  await requireContext();
  const { module: key } = await params;
  const info = plannedModules.find((m) => m.key === key);
  if (!info) notFound();

  return (
    <div className="max-w-2xl">
      <p className="inline-block rounded border border-warn bg-warn-soft px-2 py-0.5 text-sm font-medium text-warn">
        Planned for phase {info.phase}. Not built yet.
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{info.label}</h1>
      <p className="mt-2 text-lg text-muted">{info.description}</p>

      <h2 className="mt-8 text-lg font-semibold">What is planned</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        {info.planned.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-muted">
        Nothing on this page works yet and no data is collected for it. The order of work is described in
        docs/roadmap.md in the repository.
      </p>
    </div>
  );
}
