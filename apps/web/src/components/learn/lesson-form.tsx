'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Markdown } from './markdown';
import {
  lessonLevels,
  lessonWidgetKeys,
  lessonWidgetLabels,
  parseLines,
  suggestReferenceId,
  type LessonBody,
  type LessonLevel,
} from '@research-atlas/domain';

type WidgetKey = (typeof lessonWidgetKeys)[number];

interface LessonFormProps {
  concept: { id: string; title: string; sharedWithGuests: boolean };
  /** Present when publishing a new version of an existing lesson. */
  lesson?: {
    id: string;
    slug: string;
    version: number;
    title: string;
    summary: string;
    level: LessonLevel;
    estimatedMinutes: number;
    widgetKey: string | null;
    sharedWithGuests: boolean;
    license: string;
    body: LessonBody;
    canDelete: boolean;
  };
}

interface ReferenceDraft {
  key: number;
  id: string;
  citation: string;
  doi: string;
  url: string;
}

const SECTIONS = [
  { key: 'concept', label: 'Concept', help: 'What the idea is, in plain terms.' },
  { key: 'theory', label: 'Theory', help: 'The reasoning and the equations, with their limits.' },
  { key: 'code', label: 'Code', help: 'A runnable example in a fenced code block.' },
  { key: 'example', label: 'Example', help: 'A worked case with its numbers. Label synthetic data as synthetic.' },
] as const;

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => null)) as {
    error?: { message?: string; details?: { path: string; message: string }[] };
    lesson?: { slug: string; version: number };
  } | null;
  if (!response.ok) {
    const detail = json?.error?.details?.[0];
    throw new Error(detail ? `${json?.error?.message} (${detail.path}: ${detail.message})` : (json?.error?.message ?? 'The server rejected the lesson.'));
  }
  return json;
}

/**
 * Write a lesson or the next version of one. Saved through /api/v1/lessons;
 * the database checks that the caller is a curator and validates the content.
 */
export function LessonForm({ concept, lesson }: LessonFormProps) {
  const router = useRouter();
  const id = useId();
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [summary, setSummary] = useState(lesson?.summary ?? '');
  const [level, setLevel] = useState<LessonLevel>(lesson?.level ?? 'introductory');
  const [minutes, setMinutes] = useState(String(lesson?.estimatedMinutes ?? 20));
  const [widgetKey, setWidgetKey] = useState(lesson?.widgetKey ?? '');
  const [guests, setGuests] = useState(lesson?.sharedWithGuests ?? false);
  const [license, setLicense] = useState(lesson?.license ?? '');
  const [objectives, setObjectives] = useState(lesson?.body.objectives.join('\n') ?? '');
  const [assumptions, setAssumptions] = useState(lesson?.body.assumptions.join('\n') ?? '');
  const [previewing, setPreviewing] = useState<Record<string, boolean>>({});
  const [sections, setSections] = useState({
    concept: lesson?.body.concept ?? '',
    theory: lesson?.body.theory ?? '',
    code: lesson?.body.code ?? '',
    example: lesson?.body.example ?? '',
  });
  const [references, setReferences] = useState<ReferenceDraft[]>(
    () => lesson?.body.references.map((r, index) => ({ key: index, id: r.id, citation: r.citation, doi: r.doi ?? '', url: r.url ?? '' })) ?? [],
  );
  const [nextKey, setNextKey] = useState(lesson?.body.references.length ?? 0);
  const [changeNote, setChangeNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  const updateReference = (key: number, change: Partial<ReferenceDraft>) =>
    setReferences((list) => list.map((reference) => (reference.key === key ? { ...reference, ...change } : reference)));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const taken: string[] = [];
    const fields = {
      title,
      summary,
      level,
      estimatedMinutes: Number(minutes),
      widgetKey: widgetKey === '' ? null : widgetKey,
      access: guests ? 'guest_shared' : 'workspace',
      license,
      body: {
        objectives: parseLines(objectives),
        assumptions: parseLines(assumptions),
        ...sections,
        references: references
          .filter((reference) => reference.citation.trim() !== '')
          .map((reference) => {
            const referenceId = reference.id.trim() || suggestReferenceId(reference.citation, taken);
            taken.push(referenceId);
            return { id: referenceId, citation: reference.citation, doi: reference.doi.trim() || null, url: reference.url.trim() || null };
          }),
      },
    };
    try {
      if (lesson) {
        const result = await send('PUT', `/api/v1/lessons/${lesson.id}`, { ...fields, expectedVersion: lesson.version, changeNote });
        if (result?.lesson?.version === lesson.version) {
          setMessage({ kind: 'done', text: 'Nothing changed, so no new version was published.' });
          setPending(false);
          return;
        }
        router.push(`/learn/lessons/${lesson.slug}`);
      } else {
        const result = await send('POST', '/api/v1/lessons', { ...fields, conceptId: concept.id });
        router.push(`/learn/lessons/${result?.lesson?.slug}`);
      }
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The lesson was not saved.' });
      setPending(false);
    }
  }

  async function onDelete() {
    if (!lesson) return;
    setPending(true);
    setMessage(null);
    try {
      await send('DELETE', `/api/v1/lessons/${lesson.id}`);
      router.push('/learn');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The lesson was not deleted.' });
      setConfirmingDelete(false);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8" data-testid="lesson-form">
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">About the lesson</legend>
        <div>
          <label htmlFor={`${id}-title`} className="block text-sm font-medium">
            Title
          </label>
          <input id={`${id}-title`} className="field mt-1" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-summary`} className="block text-sm font-medium">
            Summary
          </label>
          <textarea id={`${id}-summary`} className="field mt-1 min-h-16" maxLength={1000} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-4">
          <div>
            <label htmlFor={`${id}-level`} className="block text-sm font-medium">
              Level
            </label>
            <select id={`${id}-level`} className="field mt-1 w-44" value={level} onChange={(e) => setLevel(e.target.value as LessonLevel)}>
              {lessonLevels.map((value) => (
                <option key={value} value={value}>
                  {value[0]!.toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-minutes`} className="block text-sm font-medium">
              Estimated minutes
            </label>
            <input id={`${id}-minutes`} type="number" min={1} max={600} required className="field mt-1 w-32" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`${id}-widget`} className="block text-sm font-medium">
              Interactive example
            </label>
            <select id={`${id}-widget`} className="field mt-1 w-72 max-w-full" value={widgetKey} onChange={(e) => setWidgetKey(e.target.value)}>
              <option value="">None</option>
              {lessonWidgetKeys.map((key: WidgetKey) => (
                <option key={key} value={key}>
                  {lessonWidgetLabels[key]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-license`} className="block text-sm font-medium">
            Content license
          </label>
          <input
            id={`${id}-license`}
            className="field mt-1"
            required
            maxLength={300}
            value={license}
            onChange={(e) => setLicense(e.target.value)}
            aria-describedby={`${id}-license-help`}
          />
          <p id={`${id}-license-help`} className="mt-1 text-sm text-muted">
            The terms under which this text may be reused, or that none have been decided. Only publish text you wrote or
            are allowed to use.
          </p>
        </div>
        <label className="flex items-start gap-2 text-[0.95rem]">
          <input type="checkbox" className="mt-1" checked={guests} disabled={!concept.sharedWithGuests} onChange={(e) => setGuests(e.target.checked)} />
          <span>
            Share with guests of this workspace
            <span className="block text-sm text-muted">
              {concept.sharedWithGuests
                ? 'Otherwise only the owner, admins, the PI and members can read it.'
                : `Not available: ${concept.title} is not shared with guests.`}
            </span>
          </span>
        </label>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">What the learner gets</legend>
        <div>
          <label htmlFor={`${id}-objectives`} className="block text-sm font-medium">
            After this lesson you can
          </label>
          <textarea
            id={`${id}-objectives`}
            className="field mt-1 min-h-24"
            required
            value={objectives}
            onChange={(e) => setObjectives(e.target.value)}
            aria-describedby={`${id}-objectives-help`}
          />
          <p id={`${id}-objectives-help`} className="mt-1 text-sm text-muted">
            One objective per line, at most twelve.
          </p>
        </div>
        <div>
          <label htmlFor={`${id}-assumptions`} className="block text-sm font-medium">
            Assumptions in this lesson
          </label>
          <textarea
            id={`${id}-assumptions`}
            className="field mt-1 min-h-20"
            value={assumptions}
            onChange={(e) => setAssumptions(e.target.value)}
            aria-describedby={`${id}-assumptions-help`}
          />
          <p id={`${id}-assumptions-help`} className="mt-1 text-sm text-muted">
            One per line: approximations, units, and whether any data are synthetic.
          </p>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold">Sections</legend>
        <p className="text-sm text-muted">
          Written in Markdown. Raw HTML is not rendered. Write formulas between dollar signs:{' '}
          <code className="font-mono">$E_a$</code> inside a sentence, <code className="font-mono">$$ ... $$</code> on
          lines of their own for a displayed equation. Open a preview to see the result before publishing.
        </p>
        {SECTIONS.map((section) => (
          <div key={section.key}>
            <label htmlFor={`${id}-${section.key}`} className="block text-sm font-medium">
              {section.label}
            </label>
            <textarea
              id={`${id}-${section.key}`}
              className="field mt-1 min-h-40 font-mono text-[0.85rem]"
              required
              value={sections[section.key]}
              onChange={(e) => setSections((current) => ({ ...current, [section.key]: e.target.value }))}
              aria-describedby={`${id}-${section.key}-help`}
            />
            <p id={`${id}-${section.key}-help`} className="mt-1 text-sm text-muted">
              {section.help}
            </p>
            <details
              className="mt-2 rounded-md border border-line"
              onToggle={(e) => {
                const open = e.currentTarget.open;
                setPreviewing((current) => ({ ...current, [section.key]: open }));
              }}
            >
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Preview of {section.label.toLowerCase()}</summary>
              <div className="border-t border-line px-4 py-3" data-testid={`preview-${section.key}`}>
                {previewing[section.key] ? (
                  sections[section.key].trim() ? (
                    <Markdown>{sections[section.key]}</Markdown>
                  ) : (
                    <p className="text-sm text-muted">Nothing to preview yet.</p>
                  )
                ) : null}
              </div>
            </details>
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold">References</legend>
        <p className="mt-1 text-sm text-muted">
          Cite only sources you have read. Each citation starts as &ldquo;not yet checked&rdquo; and is confirmed separately by a
          reviewer.
        </p>
        <ol className="mt-3 space-y-4">
          {references.map((reference, index) => (
            <li key={reference.key} className="panel space-y-3 p-4">
              <div>
                <label htmlFor={`${id}-citation-${reference.key}`} className="block text-sm font-medium">
                  Citation {index + 1}
                </label>
                <textarea
                  id={`${id}-citation-${reference.key}`}
                  className="field mt-1 min-h-16"
                  maxLength={1000}
                  value={reference.citation}
                  onChange={(e) => updateReference(reference.key, { citation: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="min-w-0 flex-1">
                  <label htmlFor={`${id}-doi-${reference.key}`} className="block text-sm font-medium">
                    DOI of citation {index + 1} (optional)
                  </label>
                  <input
                    id={`${id}-doi-${reference.key}`}
                    className="field mt-1"
                    placeholder="10.1234/example"
                    value={reference.doi}
                    onChange={(e) => updateReference(reference.key, { doi: e.target.value })}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label htmlFor={`${id}-url-${reference.key}`} className="block text-sm font-medium">
                    Link of citation {index + 1} (optional, https)
                  </label>
                  <input
                    id={`${id}-url-${reference.key}`}
                    className="field mt-1"
                    type="url"
                    value={reference.url}
                    onChange={(e) => updateReference(reference.key, { url: e.target.value })}
                  />
                </div>
              </div>
              <button type="button" className="btn btn-quiet" onClick={() => setReferences((list) => list.filter((r) => r.key !== reference.key))}>
                Remove citation {index + 1}
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className="btn mt-3"
          disabled={references.length >= 40}
          onClick={() => {
            setReferences((list) => [...list, { key: nextKey, id: '', citation: '', doi: '', url: '' }]);
            setNextKey((key) => key + 1);
          }}
        >
          Add a reference
        </button>
      </fieldset>

      {lesson ? (
        <div>
          <label htmlFor={`${id}-note`} className="block text-sm font-medium">
            What changed in this version (optional)
          </label>
          <input id={`${id}-note`} className="field mt-1" maxLength={500} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} />
        </div>
      ) : null}

      <div>
        <p className="mb-3 max-w-[68ch] rounded-md border border-line bg-sunken px-3 py-2 text-sm text-muted">
          {lesson
            ? `Publishing creates version ${lesson.version + 1}. It starts as a draft and its citations start unchecked, even if version ${lesson.version} was reviewed. Earlier versions are kept.`
            : 'The lesson is created as a draft. A reviewer marks it as reviewed and checks its citations.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? 'Saving…' : lesson ? `Publish version ${lesson.version + 1}` : 'Create lesson'}
          </button>
          {lesson?.canDelete ? (
            confirmingDelete ? (
              <>
                <button type="button" className="btn" disabled={pending} onClick={onDelete}>
                  Confirm deletion
                </button>
                <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(false)}>
                  Keep the lesson
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(true)}>
                Delete lesson
              </button>
            )
          ) : null}
        </div>
        {confirmingDelete ? (
          <p className="mt-2 text-sm text-warn">
            Deleting removes every version of the lesson, its citation checks and learners&apos; progress on it. This cannot be
            undone here.
          </p>
        ) : null}
        <p role="status" aria-live="polite" className={`mt-2 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
          {message?.text ?? ''}
        </p>
      </div>
    </form>
  );
}
