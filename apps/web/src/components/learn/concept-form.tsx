'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { entityTypeLabels, learnEntityTypes, parseTags, type AccessLevel, type LearnEntityType } from '@research-atlas/domain';

interface ConceptFormProps {
  /** Present when editing an existing concept; absent when creating one. */
  concept?: {
    id: string;
    version: number;
    type: LearnEntityType;
    title: string;
    summary: string;
    tags: string[];
    access: AccessLevel;
    canDelete: boolean;
  };
}

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => null)) as { error?: { message?: string }; concept?: { id: string; version: number } } | null;
  if (!response.ok) throw new Error(json?.error?.message ?? 'The server rejected the change.');
  return json;
}

/** Create or edit a concept. Saved through /api/v1/concepts; the database checks that the caller is a curator. */
export function ConceptForm({ concept }: ConceptFormProps) {
  const router = useRouter();
  const id = useId();
  const [title, setTitle] = useState(concept?.title ?? '');
  const [type, setType] = useState<LearnEntityType>(concept?.type ?? 'concept');
  const [summary, setSummary] = useState(concept?.summary ?? '');
  const [topics, setTopics] = useState(concept?.tags.join(', ') ?? '');
  const [guests, setGuests] = useState(concept?.access === 'guest_shared');
  const [changeNote, setChangeNote] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  const tags = parseTags(topics);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const fields = { type, title, summary, tags, access: guests ? 'guest_shared' : 'workspace' };
    try {
      if (concept) {
        const result = await send('PUT', `/api/v1/concepts/${concept.id}`, { ...fields, expectedVersion: concept.version, changeNote });
        const saved = result?.concept?.version ?? concept.version;
        setChangeNote('');
        setMessage({
          kind: 'done',
          text:
            saved === concept.version
              ? 'Nothing changed, so nothing was saved.'
              : `Saved as version ${saved}. The concept is a draft until it is reviewed again.`,
        });
        router.refresh();
      } else {
        const result = await send('POST', '/api/v1/concepts', fields);
        router.push(`/learn/concepts/${result?.concept?.id}`);
        router.refresh();
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The concept was not saved.' });
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!concept) return;
    setPending(true);
    setMessage(null);
    try {
      await send('DELETE', `/api/v1/concepts/${concept.id}`);
      router.push('/learn?reach=all&view=list');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The concept was not deleted.' });
      setConfirmingDelete(false);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" data-testid="concept-form">
      <div>
        <label htmlFor={`${id}-title`} className="block text-sm font-medium">
          Title
        </label>
        <input id={`${id}-title`} className="field mt-1" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label htmlFor={`${id}-type`} className="block text-sm font-medium">
          Type
        </label>
        <select id={`${id}-type`} className="field mt-1 w-64 max-w-full" value={type} onChange={(e) => setType(e.target.value as LearnEntityType)}>
          {learnEntityTypes.map((value) => (
            <option key={value} value={value}>
              {entityTypeLabels[value]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-summary`} className="block text-sm font-medium">
          Summary
        </label>
        <textarea
          id={`${id}-summary`}
          className="field mt-1 min-h-24"
          maxLength={1000}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          aria-describedby={`${id}-summary-help`}
        />
        <p id={`${id}-summary-help`} className="mt-1 text-sm text-muted">
          One or two sentences that say what the concept is. Shown in the map, the list and search.
        </p>
      </div>
      <div>
        <label htmlFor={`${id}-topics`} className="block text-sm font-medium">
          Topics
        </label>
        <input
          id={`${id}-topics`}
          className="field mt-1"
          value={topics}
          onChange={(e) => setTopics(e.target.value)}
          aria-describedby={`${id}-topics-help`}
        />
        <p id={`${id}-topics-help`} className="mt-1 text-sm text-muted">
          Separate topics with commas, at most eight.{' '}
          {tags.length > 0 ? `Will be saved as: ${tags.join(', ')}.` : 'No topic will be saved.'}
        </p>
      </div>
      <label className="flex items-start gap-2 text-[0.95rem]">
        <input type="checkbox" className="mt-1" checked={guests} onChange={(e) => setGuests(e.target.checked)} />
        <span>
          Share with guests of this workspace
          <span className="block text-sm text-muted">Otherwise only the owner, admins, the PI and members can see it.</span>
        </span>
      </label>
      {concept ? (
        <div>
          <label htmlFor={`${id}-note`} className="block text-sm font-medium">
            What changed (optional)
          </label>
          <input id={`${id}-note`} className="field mt-1" maxLength={500} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : concept ? 'Save changes' : 'Create concept'}
        </button>
        {concept?.canDelete ? (
          confirmingDelete ? (
            <>
              <button type="button" className="btn" disabled={pending} onClick={onDelete}>
                Confirm deletion
              </button>
              <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(false)}>
                Keep the concept
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setConfirmingDelete(true)}>
              Delete concept
            </button>
          )
        ) : null}
      </div>
      {confirmingDelete ? (
        <p className="text-sm text-warn">Deleting removes the concept, its links and its edit history. This cannot be undone here.</p>
      ) : null}
      <p role="status" aria-live="polite" className={`min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
    </form>
  );
}
