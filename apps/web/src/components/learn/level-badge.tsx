import { lessonLevelLabels, type Lang, type LessonLevel } from '@research-atlas/domain';

/**
 * Lesson level as a small badge: one, two or three filled bars plus the level
 * name, so the level never depends on color alone. `compact` shows the bars only
 * (for places where the name is written next to it).
 */
export function LevelBadge({ level, lang, compact = false }: { level: LessonLevel; lang: Lang; compact?: boolean }) {
  const filled = { introductory: 1, intermediate: 2, advanced: 3 }[level];
  const label = lessonLevelLabels[lang][level];
  const tone = {
    introductory: 'border-ok text-ok bg-ok-soft',
    intermediate: 'border-accent text-accent-strong bg-accent-soft',
    advanced: 'border-warn text-warn bg-warn-soft',
  }[level];
  const bars = (
    <svg aria-hidden="true" width="13" height="11" viewBox="0 0 13 11" className="shrink-0">
      {[0, 1, 2].map((index) => (
        <rect
          key={index}
          x={index * 4.5}
          y={7 - index * 3}
          width="3.4"
          height={4 + index * 3}
          rx="0.8"
          fill={index < filled ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
  if (compact) return <span className={level === 'introductory' ? 'text-ok' : level === 'intermediate' ? 'text-accent-strong' : 'text-warn'}>{bars}</span>;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}
      data-level={level}
    >
      {bars}
      {label}
    </span>
  );
}
