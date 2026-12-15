'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface MemberRightsProps {
  userId: string;
  name: string;
  canReview: boolean;
  canCurate: boolean;
}

/**
 * Two checkboxes that designate one member as reviewer and curator. Each
 * change is saved at once through PUT /api/v1/members/{id}/rights; the
 * database checks that the caller may decide this.
 */
export function MemberRights({ userId, name, canReview, canCurate }: MemberRightsProps) {
  const router = useRouter();
  const [rights, setRights] = useState({ canReview, canCurate });
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'done' | 'error'; text: string } | null>(null);

  async function save(next: { canReview: boolean; canCurate: boolean }, done: string) {
    const previous = rights;
    setRights(next);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/members/${userId}/rights`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) throw new Error(body?.error?.message ?? 'The server rejected the change.');
      setMessage({ kind: 'done', text: done });
      router.refresh();
    } catch (error) {
      setRights(previous);
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'The change was not saved.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4"
            checked={rights.canReview}
            disabled={pending}
            aria-label={`${name} reviews content`}
            onChange={(event) =>
              save(
                { ...rights, canReview: event.target.checked },
                event.target.checked ? `${name} can now review content.` : `${name} no longer reviews content.`,
              )
            }
          />
          <span>Reviews</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4"
            checked={rights.canCurate}
            disabled={pending}
            aria-label={`${name} curates content`}
            onChange={(event) =>
              save(
                { ...rights, canCurate: event.target.checked },
                event.target.checked ? `${name} can now write and edit content.` : `${name} no longer writes or edits content.`,
              )
            }
          />
          <span>Curates</span>
        </label>
      </div>
      <p role="status" aria-live="polite" className={`mt-1 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
    </div>
  );
}
