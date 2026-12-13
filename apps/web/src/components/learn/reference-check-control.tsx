'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import {
  availableReferenceOutcomes,
  type ReferenceCheckOutcome,
  type ReferenceCheckStatus,
} from '@research-atlas/domain';

interface ReferenceCheckControlProps {
  lessonId: string;
  referenceId: string;
  status: ReferenceCheckStatus;
  /** How the citation is named to the reviewer, e.g. "citation 2". */
  subject: string;
}

const ACTIONS: Record<ReferenceCheckOutcome, { label: string; done: string }> = {
  confirmed: { label: 'Confirm', done: 'Recorded: the citation matches its source.' },
  problem: { label: 'Report a problem with', done: 'Problem recorded.' },
  withdrawn: { label: 'Clear the check of', done: 'Check cleared. The citation is unchecked again.' },
};

/**
 * Lets a reviewer record the result of comparing a citation with its source.
 * Saved through POST /api/v1/lessons/{id}/reference-checks; the database
 * verifies that the caller is a reviewer.
 */
export function ReferenceCheckControl({ lessonId, referenceId, status, subject }: ReferenceCheckControlProps) {
  const router = useRouter();
  const noteId = useId();
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  async function record(outcome: ReferenceCheckOutcome, text = '') {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/lessons/${lessonId}/reference-checks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceId, outcome, note: text }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(body?.error?.message ?? 'The server rejected the check.');
      setMessage({ kind: 'done', text: ACTIONS[outcome].done });
      setReporting(false);
      setNote('');
      router.refresh();
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The check was not saved.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-2 font-sans">
      {reporting ? (
        <div className="space-y-2">
          <label htmlFor={noteId} className="block text-sm font-medium">
            What is wrong with {subject}?
          </label>
          <textarea
            id={noteId}
            className="field min-h-20"
            maxLength={2000}
            required
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={pending || note.trim() === ''} onClick={() => record('problem', note)}>
              {pending ? 'Saving…' : 'Save the problem'}
            </button>
            <button type="button" className="btn" disabled={pending} onClick={() => setReporting(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {availableReferenceOutcomes(status).map((outcome) => (
            <button
              key={outcome}
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => {
                setMessage(null);
                if (outcome === 'problem') setReporting(true);
                else void record(outcome);
              }}
            >
              {ACTIONS[outcome].label} {subject}
            </button>
          ))}
        </div>
      )}
      <p role="status" aria-live="polite" className={`mt-1 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
    </div>
  );
}
