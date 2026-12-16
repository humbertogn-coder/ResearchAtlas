'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Lang, ProgressStatus } from '@research-atlas/domain';
import { uiText } from '@/lib/ui-text';
import { ProgressPill } from '../ui/status';

interface LessonProgressProps {
  lessonId: string;
  initialStatus: ProgressStatus;
  lang?: Lang;
}

type ActionLabel = 'start' | 'complete' | 'clear';
const ACTIONS: Record<ProgressStatus, { status: ProgressStatus; label: ActionLabel; primary?: boolean }[]> = {
  not_started: [
    { status: 'in_progress', label: 'start', primary: true },
    { status: 'completed', label: 'complete' },
  ],
  in_progress: [
    { status: 'completed', label: 'complete', primary: true },
    { status: 'not_started', label: 'clear' },
  ],
  completed: [{ status: 'not_started', label: 'clear' }],
};

/** The learner's own progress on a lesson. Saved through PUT /api/v1/lessons/{id}/progress. */
export function LessonProgress({ lessonId, initialStatus, lang = 'en' }: LessonProgressProps) {
  const text = uiText[lang];
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'saved' | 'error'; text: string } | null>(null);

  async function save(next: ProgressStatus) {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/v1/lessons/${lessonId}/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? text.progressControl.rejected);
      }
      const body = (await response.json()) as { progress: { status: ProgressStatus } };
      setStatus(body.progress.status);
      const label = text.progress[body.progress.status].toLowerCase();
      setMessage({ kind: 'saved', text: lang === 'es' ? `Avance guardado: ${label}.` : `Progress saved: ${label}.` });
      router.refresh();
    } catch (error) {
      setMessage({
        kind: 'error',
        text:
          lang === 'es'
            ? `No se guardó el avance. ${error instanceof Error ? error.message : ''} Inténtalo de nuevo.`
            : `Progress was not saved. ${error instanceof Error ? error.message : ''} Try again.`,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div data-testid="lesson-progress">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{text.progressControl.heading}</h2>
        <ProgressPill status={status} lang={lang} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {ACTIONS[status].map((action) => (
          <button
            key={action.status}
            type="button"
            className={`btn ${action.primary ? 'btn-primary' : ''}`}
            disabled={pending}
            onClick={() => save(action.status)}
          >
            {text.progressControl[action.label]}
          </button>
        ))}
      </div>
      <p role="status" aria-live="polite" className={`mt-2 min-h-5 text-sm ${message?.kind === 'error' ? 'text-danger' : 'text-muted'}`}>
        {message?.text ?? ''}
      </p>
      <p className="text-xs text-muted">{text.progressControl.private}</p>
    </div>
  );
}
