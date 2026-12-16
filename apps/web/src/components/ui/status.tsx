import {
  progressStatusLabels,
  type Lang,
  type ProgressStatus,
  type ReviewStatus,
} from '@research-atlas/domain';
import { reviewStatusLabel, uiText } from '@/lib/ui-text';
import { formatTimestamp } from '@/lib/format';

/** Progress shown as a glyph plus words, never as color alone. */
export function ProgressPill({ status, lang = 'en' }: { status: ProgressStatus; lang?: Lang }) {
  const style = {
    not_started: 'border-line-strong text-muted',
    in_progress: 'border-warn bg-warn-soft text-warn',
    completed: 'border-ok bg-ok-soft text-ok',
  }[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}>
      <ProgressGlyph status={status} />
      {lang === 'en' ? progressStatusLabels[status] : uiText[lang].progress[status]}
    </span>
  );
}

/** Empty, half-filled or filled circle. Drawn as SVG so it does not depend on font coverage. */
export function ProgressGlyph({ status }: { status: ProgressStatus }) {
  return (
    <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="shrink-0">
      <circle cx="5" cy="5" r="4" fill={status === 'completed' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" />
      {status === 'in_progress' ? <path d="M5 1a4 4 0 0 1 0 8z" fill="currentColor" /> : null}
    </svg>
  );
}

interface ReviewNoteProps {
  status: ReviewStatus;
  lang?: Lang;
  reviewedAt?: string | null;
  /** Null when the viewer may not see member names (guests). */
  reviewedByName?: string | null;
}

/** Review state in words: who reviewed a record and when, or that nobody has. */
export function ReviewNote({ status, reviewedAt, reviewedByName, lang = 'en' }: ReviewNoteProps) {
  if (status !== 'reviewed')
    return <span className="text-xs text-muted">{reviewStatusLabel(status, lang)}</span>;
  return (
    <span className="inline-flex items-baseline gap-1 text-xs text-ok">
      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="shrink-0 translate-y-px">
        <path d="M1.5 5.4 4 7.8 8.5 2.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        {lang === 'es' ? 'Revisado' : 'Reviewed'}
        {reviewedByName ? (lang === 'es' ? ` por ${reviewedByName}` : ` by ${reviewedByName}`) : ''}
        {reviewedAt ? (
          <>
            {lang === 'es' ? ' el ' : ' on '}
            <time dateTime={reviewedAt}>{formatTimestamp(reviewedAt)}</time>
          </>
        ) : null}
      </span>
    </span>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded border border-line bg-sunken px-1.5 py-0.5 text-xs text-muted">{children}</span>
  );
}

/** Marks synthetic records so they are never mistaken for real research data. */
export function DemoNotice({ children, lang = 'en' }: { children?: React.ReactNode; lang?: Lang }) {
  return (
    <p className="rounded-md border border-line bg-sunken px-3 py-2 text-sm text-muted">
      <strong className="font-semibold text-ink">{lang === 'es' ? 'Datos sintéticos de demostración.' : 'Synthetic demo data.'}</strong>{' '}
      {children ?? 'The people, projects and records in this workspace are invented.'}
    </p>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong px-5 py-8 text-center">
      <p className="font-medium">{title}</p>
      {children ? <div className="mx-auto mt-1 max-w-[52ch] text-sm text-muted">{children}</div> : null}
    </div>
  );
}
