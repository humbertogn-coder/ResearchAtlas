'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { availableReviewDecision, type ReviewStatus, type ReviewTarget } from '@research-atlas/domain';

interface ReviewControlProps {
  targetType: ReviewTarget;
  targetId: string;
  status: ReviewStatus;
  /** What is being reviewed, for the accessible name of the buttons. */
  subject: string;
  /** Shown before confirming an approval, e.g. about unchecked citations. */
  caution?: string;
}

const COPY = {
  approved: {
    action: 'Mark as reviewed',
    confirm: 'Confirm review',
    noteLabel: 'Note for the review history (optional)',
    done: 'Marked as reviewed.',
  },
  reopened: {
    action: 'Reopen review',
    confirm: 'Confirm reopening',
    noteLabel: 'Reason for reopening (optional)',
    done: 'Review reopened. The record is a draft again.',
  },
} as const;

/**
 * Lets a reviewer approve a record or reopen its review. Saved through
 * POST /api/v1/reviews; the database checks that the caller is a reviewer.
 */
export function ReviewControl({ targetType, targetId, status, subject, caution }: ReviewControlProps) {
  const router = useRouter();
  const noteId = useId();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  const decision = availableReviewDecision(status);
  if (!decision) return null;
  const copy = COPY[decision];

  async function submit() {
    if (!decision) return;
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch('/api/v1/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, decision, note }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(body?.error?.message ?? 'The server rejected the review.');
      setMessage({ kind: 'done', text: copy.done });
      setOpen(false);
      setNote('');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The review was not saved.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      {open ? (
        <div className="space-y-2">
          {decision === 'approved' && caution ? (
            <p className="rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">{caution}</p>
          ) : null}
          <label htmlFor={noteId} className="block text-sm font-medium">
            {copy.noteLabel}
          </label>
          <textarea
            id={noteId}
            className="field min-h-20"
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={pending} onClick={submit}>
              {pending ? 'Saving…' : copy.confirm}
            </button>
            <button type="button" className="btn" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`btn ${decision === 'approved' ? 'btn-primary' : ''}`}
          aria-label={`${copy.action}: ${subject}`}
          onClick={() => {
            setMessage(null);
            setOpen(true);
          }}
        >
          {copy.action}
        </button>
      )}
      <p role="status" aria-live="polite" className={`mt-1 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
    </div>
  );
}
