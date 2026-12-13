'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { relationTypeLabels, type LearnRelationType, type RelationType, type ReviewStatus } from '@research-atlas/domain';
import { ReviewNote } from '../ui/status';

interface LinkEditorProps {
  concept: { id: string; title: string };
  links: {
    id: string;
    type: RelationType;
    direction: 'out' | 'in';
    other: { id: string; title: string };
    rationale: string;
    reviewStatus: ReviewStatus;
  }[];
  /** Other concepts that can be linked. */
  candidates: { id: string; title: string }[];
  canEdit: boolean;
}

/** Each option names the relation as read from this concept, and which end this concept is. */
const RELATIONS: { value: string; label: string; type: LearnRelationType; thisIsSource: boolean }[] = [
  { value: 'requires', label: 'requires', type: 'requires', thisIsSource: true },
  { value: 'required-by', label: 'is required by', type: 'requires', thisIsSource: false },
  { value: 'uses', label: 'uses', type: 'uses', thisIsSource: true },
  { value: 'used-by', label: 'is used by', type: 'uses', thisIsSource: false },
  { value: 'related', label: 'is related to', type: 'related_to', thisIsSource: true },
];

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(json?.error?.message ?? 'The server rejected the change.');
  }
}

/** Lists the links of a concept and lets a curator add or remove them. */
export function LinkEditor({ concept, links, candidates, canEdit }: LinkEditorProps) {
  const router = useRouter();
  const id = useId();
  const [relation, setRelation] = useState('requires');
  const [otherId, setOtherId] = useState('');
  const [rationale, setRationale] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  async function run(action: () => Promise<void>, done: string) {
    setPending(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: 'done', text: done });
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The change was not saved.' });
    } finally {
      setPending(false);
    }
  }

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    const choice = RELATIONS.find((r) => r.value === relation)!;
    await run(async () => {
      await send('POST', '/api/v1/links', {
        sourceId: choice.thisIsSource ? concept.id : otherId,
        targetId: choice.thisIsSource ? otherId : concept.id,
        type: choice.type,
        rationale,
      });
      setOtherId('');
      setRationale('');
    }, 'Link added as a draft.');
  }

  return (
    <div data-testid="link-editor">
      {links.length === 0 ? (
        <p className="text-sm text-muted">This concept has no links yet.</p>
      ) : (
        <ul className="panel divide-y divide-line">
          {links.map((link) => {
            const text =
              link.direction === 'out'
                ? `${concept.title} ${relationTypeLabels[link.type]} ${link.other.title}`
                : `${link.other.title} ${relationTypeLabels[link.type]} ${concept.title}`;
            return (
              <li key={link.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-3">
                <div className="min-w-0 max-w-[60ch]">
                  <p className="font-medium">{text}</p>
                  {link.rationale ? <p className="text-sm text-muted">{link.rationale}</p> : null}
                  <p className="mt-0.5">
                    <ReviewNote status={link.reviewStatus} />
                  </p>
                </div>
                {canEdit ? (
                  removing === link.id ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn"
                        disabled={pending}
                        onClick={() => run(() => send('DELETE', `/api/v1/links/${link.id}`), 'Link removed.').then(() => setRemoving(null))}
                      >
                        Confirm removal
                      </button>
                      <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setRemoving(null)}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-quiet" aria-label={`Remove link: ${text}`} onClick={() => setRemoving(link.id)}>
                      Remove
                    </button>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit ? (
        <form onSubmit={onAdd} className="mt-5 space-y-3">
          <h3 className="text-base font-semibold">Add a link</h3>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor={`${id}-relation`} className="block text-sm font-medium">
                {concept.title}
              </label>
              <select id={`${id}-relation`} className="field mt-1 w-44" value={relation} onChange={(e) => setRelation(e.target.value)}>
                {RELATIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor={`${id}-other`} className="block text-sm font-medium">
                Other concept
              </label>
              <select id={`${id}-other`} className="field mt-1" required value={otherId} onChange={(e) => setOtherId(e.target.value)}>
                <option value="">Choose a concept</option>
                {candidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor={`${id}-rationale`} className="block text-sm font-medium">
              Reason for the link
            </label>
            <textarea
              id={`${id}-rationale`}
              className="field mt-1 min-h-16"
              required
              maxLength={500}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              aria-describedby={`${id}-rationale-help`}
            />
            <p id={`${id}-rationale-help`} className="mt-1 text-sm text-muted">
              Say why the relation holds. Use &ldquo;is related to&rdquo; for a thematic link; &ldquo;requires&rdquo; means one must be
              learned first.
            </p>
          </div>
          <button type="submit" className="btn btn-primary" disabled={pending || otherId === '' || rationale.trim() === ''}>
            Add link
          </button>
        </form>
      ) : null}
      <p role="status" aria-live="polite" className={`mt-2 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
    </div>
  );
}
