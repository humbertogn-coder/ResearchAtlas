'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';

interface LessonOption {
  id: string;
  title: string;
  guestShared: boolean;
}

interface PathFormProps {
  lessons: LessonOption[];
  /** The path being edited; omit to create one. */
  path?: {
    id: string;
    version: number;
    title: string;
    description: string;
    guestShared: boolean;
    steps: { lessonId: string; note: string }[];
  };
}

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => null)) as {
    error?: { message?: string; details?: { path: string; message: string }[] };
    path?: { version: number };
  } | null;
  if (!response.ok) {
    const detail = json?.error?.details?.[0];
    throw new Error(detail ? `${json?.error?.message} (${detail.message})` : (json?.error?.message ?? 'The server rejected the learning path.'));
  }
  return json;
}

/**
 * Create or edit a learning path: its title, description, sharing and an
 * ordered list of lessons. The whole path is saved at once through
 * /api/v1/learning-paths; the database checks that the caller is a curator.
 */
export function PathForm({ lessons, path }: PathFormProps) {
  const router = useRouter();
  const id = useId();
  const [title, setTitle] = useState(path?.title ?? '');
  const [description, setDescription] = useState(path?.description ?? '');
  const [guests, setGuests] = useState(path?.guestShared ?? false);
  const [steps, setSteps] = useState(path?.steps ?? []);
  const [toAdd, setToAdd] = useState('');
  const [pending, setPending] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const available = lessons.filter((lesson) => !steps.some((step) => step.lessonId === lesson.id));
  const notForGuests = guests ? steps.filter((step) => byId.get(step.lessonId)?.guestShared === false) : [];
  const titleOf = (lessonId: string) => byId.get(lessonId)?.title ?? 'A lesson you cannot see';

  function move(index: number, by: -1 | 1) {
    const target = index + by;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setSteps(next);
    setAnnouncement(`${titleOf(steps[index]!.lessonId)} is now step ${target + 1} of ${steps.length}.`);
  }

  function add() {
    if (!toAdd) return;
    setSteps([...steps, { lessonId: toAdd, note: '' }]);
    setAnnouncement(`${titleOf(toAdd)} added as step ${steps.length + 1}.`);
    setToAdd('');
  }

  function remove(index: number) {
    setAnnouncement(`${titleOf(steps[index]!.lessonId)} removed from the path.`);
    setSteps(steps.filter((_, i) => i !== index));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const fields = { title, description, access: guests ? 'guest_shared' : 'workspace', steps };
    try {
      if (path) {
        const result = await send('PUT', `/api/v1/learning-paths/${path.id}`, { ...fields, expectedVersion: path.version });
        if (result?.path?.version === path.version) {
          setMessage({ kind: 'done', text: 'Nothing changed, so nothing was saved.' });
          setPending(false);
          return;
        }
      } else {
        await send('POST', '/api/v1/learning-paths', fields);
      }
      router.push('/learn');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The learning path was not saved.' });
      setPending(false);
    }
  }

  async function onDelete() {
    if (!path) return;
    setPending(true);
    setMessage(null);
    try {
      await send('DELETE', `/api/v1/learning-paths/${path.id}`);
      router.push('/learn');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The learning path was not deleted.' });
      setConfirmingDelete(false);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8" data-testid="path-form">
      <div className="space-y-4">
        <div>
          <label htmlFor={`${id}-title`} className="block text-sm font-medium">
            Title
          </label>
          <input id={`${id}-title`} className="field mt-1" required minLength={3} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-description`} className="block text-sm font-medium">
            Description
          </label>
          <textarea
            id={`${id}-description`}
            className="field mt-1 min-h-20"
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-describedby={`${id}-description-help`}
          />
          <p id={`${id}-description-help`} className="mt-1 text-sm text-muted">
            Who the path is for and what they can do at the end.
          </p>
        </div>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1 size-4" checked={guests} onChange={(e) => setGuests(e.target.checked)} />
          <span>
            Share with guests of the workspace
            <span className="block text-sm text-muted">Only possible when every lesson in the path is shared with guests.</span>
          </span>
        </label>
        {notForGuests.length > 0 ? (
          <p className="rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
            Not shared with guests: {notForGuests.map((step) => titleOf(step.lessonId)).join(', ')}. Remove these steps or keep the
            path for members.
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-lg font-semibold">Steps</legend>
        <p className="mt-1 text-sm text-muted">Learners follow the steps from top to bottom. A note says why the step is there.</p>
        {steps.length === 0 ? (
          <p className="mt-4 rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-muted">
            No steps yet. Add the first lesson below.
          </p>
        ) : (
          <ol className="mt-4 space-y-3" data-testid="path-steps">
            {steps.map((step, index) => {
              const name = titleOf(step.lessonId);
              return (
                <li key={step.lessonId} className="panel p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="font-medium">
                      <span className="text-muted">Step {index + 1}.</span> {name}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn btn-quiet" disabled={index === 0} aria-label={`Move up: ${name}`} onClick={() => move(index, -1)}>
                        Move up
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        disabled={index === steps.length - 1}
                        aria-label={`Move down: ${name}`}
                        onClick={() => move(index, 1)}
                      >
                        Move down
                      </button>
                      <button type="button" className="btn btn-quiet" aria-label={`Remove: ${name}`} onClick={() => remove(index)}>
                        Remove
                      </button>
                    </div>
                  </div>
                  <label htmlFor={`${id}-note-${step.lessonId}`} className="mt-3 block text-sm font-medium">
                    Note for {name} (optional)
                  </label>
                  <input
                    id={`${id}-note-${step.lessonId}`}
                    className="field mt-1"
                    maxLength={300}
                    value={step.note}
                    onChange={(e) => setSteps(steps.map((s, i) => (i === index ? { ...s, note: e.target.value } : s)))}
                  />
                </li>
              );
            })}
          </ol>
        )}
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label htmlFor={`${id}-add`} className="block text-sm font-medium">
              Lesson to add
            </label>
            <select id={`${id}-add`} className="field mt-1" value={toAdd} onChange={(e) => setToAdd(e.target.value)} disabled={available.length === 0}>
              <option value="">{available.length === 0 ? 'Every lesson is already in the path' : 'Choose a lesson'}</option>
              {available.map((lesson) => (
                <option key={lesson.id} value={lesson.id}>
                  {lesson.title}
                  {lesson.guestShared ? ' (shared with guests)' : ''}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn" disabled={!toAdd} onClick={add}>
            Add step
          </button>
        </div>
      </fieldset>

      <div className="border-t border-line pt-5">
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={pending || steps.length === 0}>
            {pending ? 'Saving…' : path ? 'Save learning path' : 'Create learning path'}
          </button>
          {path ? (
            confirmingDelete ? (
              <>
                <button type="button" className="btn" disabled={pending} onClick={onDelete}>
                  Confirm deletion
                </button>
                <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(false)}>
                  Keep the path
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(true)}>
                Delete learning path
              </button>
            )
          ) : null}
        </div>
        {confirmingDelete ? (
          <p className="mt-2 text-sm text-warn">
            Deleting removes the path and its notes. The lessons and everyone&apos;s progress on them are kept.
          </p>
        ) : null}
        <p role="status" aria-live="polite" className={`mt-2 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
          {message?.text ?? ''}
        </p>
      </div>
    </form>
  );
}
