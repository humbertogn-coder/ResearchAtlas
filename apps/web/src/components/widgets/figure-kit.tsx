'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Lang } from '@research-atlas/domain';

/**
 * Shared pieces of the lesson figures: an animation clock that respects
 * reduced motion and stops when the figure is off screen, play controls,
 * labelled sliders, and a small SVG line plot. Figures draw with the theme's
 * CSS variables so they work in light and dark mode.
 */

export type FigureVariant = 'concept' | 'lab';
export interface FigureProps {
  lang: Lang;
  variant: FigureVariant;
}

/** Bilingual text helper: pick the string for the reader's language. */
export const tr = (lang: Lang, en: string, es: string) => (lang === 'es' ? es : en);

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED_MOTION);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/**
 * Calls `tick(dt)` on every animation frame while `playing` is true and the
 * element in `ref` is on screen. `dt` is in seconds and capped, so a tab that
 * was in the background does not jump.
 */
export function useAnimationClock(playing: boolean, tick: (dt: number) => void, ref: React.RefObject<Element | null>) {
  const tickRef = useRef(tick);
  useEffect(() => {
    tickRef.current = tick;
  });
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true), { threshold: 0.05 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  useEffect(() => {
    if (!playing || !visible) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      // The frame timestamp can be slightly earlier than the time the loop started.
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      tickRef.current(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, visible]);
}

/**
 * A simulation whose mutable state lives outside React. `get` returns it
 * (creating it on first use), `publish` copies what the figure draws into
 * React state, and `reset` starts over. Only `view` output is read while rendering.
 */
export function useSimulation<World, View>(create: () => World, view: (world: World) => View) {
  const ref = useRef<World | null>(null);
  const [state, setState] = useState<View>(() => view(create()));
  const get = () => {
    ref.current ??= create();
    return ref.current;
  };
  const publish = () => setState(view(get()));
  const reset = () => {
    ref.current = create();
    setState(view(ref.current));
  };
  return { state, get, publish, reset };
}

/** Playing state that starts paused when the reader prefers reduced motion. */
export function usePlaying(): [boolean, (value: boolean) => void] {
  const reduced = usePrefersReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  return [choice ?? !reduced, setChoice];
}

export function PlayControls({
  lang,
  playing,
  onToggle,
  onRestart,
  onStep,
  children,
}: {
  lang: Lang;
  playing: boolean;
  onToggle: () => void;
  onRestart?: () => void;
  onStep?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-primary" onClick={onToggle} aria-pressed={playing}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className="mr-1.5">
          {playing ? <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" fill="currentColor" /> : <path d="M2.5 1.5 10.5 6l-8 4.5z" fill="currentColor" />}
        </svg>
        {playing ? tr(lang, 'Pause', 'Pausar') : tr(lang, 'Play', 'Reproducir')}
      </button>
      {onStep ? (
        <button type="button" className="btn" onClick={onStep} disabled={playing}>
          {tr(lang, 'One step', 'Un paso')}
        </button>
      ) : null}
      {onRestart ? (
        <button type="button" className="btn" onClick={onRestart}>
          {tr(lang, 'Restart', 'Reiniciar')}
        </button>
      ) : null}
      {children}
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="min-w-[12rem] flex-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-[0.85rem] tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="mt-1 w-full accent-[var(--accent)]"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Segmented choice between a few named options. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`btn ${value === option.value ? 'btn-primary' : ''}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** What the figure shows, in words, for readers who cannot see it. Also printed as the caption. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="mt-3 max-w-[68ch] text-sm text-muted">{children}</p>;
}

/** Frame for an animated SVG scene. */
export function Scene({
  width,
  height,
  label,
  children,
  sceneRef,
}: {
  width: number;
  height: number;
  label: string;
  children: ReactNode;
  sceneRef?: React.RefObject<SVGSVGElement | null>;
}) {
  return (
    <svg
      ref={sceneRef}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="h-auto w-full rounded-md border border-line bg-sunken"
      style={{ maxHeight: '26rem' }}
    >
      {children}
    </svg>
  );
}

/** Atom colors (CPK-like), always drawn with a label or outline so color is not the only cue. */
export const ATOM = {
  Li: '#8b5cf6',
  O: '#e0433b',
  F: '#3fa34d',
  C: '#7a828c',
  H: '#d9dde2',
  S: '#e2b21c',
  N: '#3b6fd8',
  P: '#e07a1f',
  e: 'var(--series-1)',
} as const;

export interface Series {
  name: string;
  points: [number, number][];
  /** 1 or 2 picks --series-1/--series-2; 'accent' and 'muted' are also allowed. */
  color?: 1 | 2 | 'accent' | 'muted';
  dashed?: boolean;
}

const seriesColor = (color: Series['color']) =>
  color === 2 ? 'var(--series-2)' : color === 'accent' ? 'var(--accent)' : color === 'muted' ? 'var(--ink-muted)' : 'var(--series-1)';

function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [min];
  const span = max - min;
  const step0 = span / count;
  const magnitude = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => span / s <= count) ?? magnitude * 10;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) ticks.push(Number(t.toPrecision(10)));
  return ticks;
}

const SUPERSCRIPT: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

/** Numbers for axis labels and readouts: plain when moderate, 10ⁿ or a×10ⁿ when tiny or huge. */
export const fmt = (value: number) => {
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 1e-3 || abs >= 1e5)) {
    const [mantissa, exponent] = value.toExponential(1).split('e');
    const power = `10${String(Number(exponent)).replace(/./g, (c) => SUPERSCRIPT[c] ?? c)}`;
    return mantissa === '1.0' ? power : `${mantissa}×${power}`;
  }
  return Number(value.toPrecision(4)).toString();
};

/**
 * A small line plot with axes, a legend for two or more series, optional
 * vertical markers, and a readout of the values under the pointer.
 */
export function LinePlot({
  series,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  markers = [],
  height = 240,
  label,
  logY = false,
}: {
  series: Series[];
  xLabel: string;
  yLabel: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  markers?: { x: number; label: string }[];
  height?: number;
  label: string;
  logY?: boolean;
}) {
  const width = 560;
  const pad = { left: 58, right: 16, top: 14, bottom: 42 };
  const all = series.flatMap((s) => s.points).filter(([, y]) => Number.isFinite(y) && (!logY || y > 0));
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => (logY ? Math.log10(y) : y));
  const [x0, x1] = xDomain ?? [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = yDomain ? (logY ? [Math.log10(yDomain[0]), Math.log10(yDomain[1])] : yDomain) : [Math.min(...ys), Math.max(...ys)];
  if (!yDomain) {
    const margin = (y1 - y0 || 1) * 0.08;
    y0 -= margin;
    y1 += margin;
  }
  const sx = (x: number) => pad.left + ((x - x0) / (x1 - x0 || 1)) * (width - pad.left - pad.right);
  const sy = (y: number) => height - pad.bottom - (((logY ? Math.log10(y) : y) - y0) / (y1 - y0 || 1)) * (height - pad.top - pad.bottom);
  const [hover, setHover] = useState<number | null>(null);

  const xTicks = niceTicks(x0, x1);
  // On a log axis, label every n-th decade so that at most six labels fit.
  const decades = Math.floor(y1) - Math.ceil(y0) + 1;
  const decadeStep = Math.max(1, Math.ceil(decades / 6));
  const yTicks = logY
    ? Array.from({ length: decades }, (_, i) => Math.ceil(y0) + i)
        .filter((exponent) => exponent % decadeStep === 0)
        .map((exponent) => 10 ** exponent)
    : niceTicks(y0, y1);

  const readout =
    hover === null
      ? null
      : series.map((s) => {
          const nearest = s.points.reduce<[number, number] | null>(
            (best, point) => (best === null || Math.abs(point[0] - hover) < Math.abs(best[0] - hover) ? point : best),
            null,
          );
          return { name: s.name, point: nearest };
        });

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        className="h-auto w-full"
        onPointerMove={(event) => {
          const box = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((event.clientX - box.left) / box.width) * width;
          if (px < pad.left || px > width - pad.right) return setHover(null);
          setHover(x0 + ((px - pad.left) / (width - pad.left - pad.right)) * (x1 - x0));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {yTicks.map((tick) => (
          <g key={`y${tick}`}>
            <line x1={pad.left} x2={width - pad.right} y1={sy(tick)} y2={sy(tick)} stroke="var(--line)" strokeWidth="1" />
            <text x={pad.left - 6} y={sy(tick)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--ink-muted)">
              {fmt(tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text key={`x${tick}`} x={sx(tick)} y={height - pad.bottom + 16} textAnchor="middle" fontSize="11" fill="var(--ink-muted)">
            {fmt(tick)}
          </text>
        ))}
        <line x1={pad.left} x2={width - pad.right} y1={height - pad.bottom} y2={height - pad.bottom} stroke="var(--line-strong)" />
        <text x={(pad.left + width - pad.right) / 2} y={height - 6} textAnchor="middle" fontSize="12" fill="var(--ink)">
          {xLabel}
        </text>
        <text
          transform={`translate(14 ${(pad.top + height - pad.bottom) / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize="12"
          fill="var(--ink)"
        >
          {yLabel}
        </text>
        {markers.map((marker) =>
          marker.x >= x0 && marker.x <= x1 ? (
            <g key={marker.label}>
              <line x1={sx(marker.x)} x2={sx(marker.x)} y1={pad.top} y2={height - pad.bottom} stroke="var(--ink-muted)" strokeDasharray="4 3" />
              <text x={sx(marker.x) + 4} y={pad.top + 11} fontSize="11" fill="var(--ink)">
                {marker.label}
              </text>
            </g>
          ) : null,
        )}
        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={seriesColor(s.color)}
            strokeWidth="2"
            strokeDasharray={s.dashed ? '6 4' : undefined}
            strokeLinejoin="round"
            points={s.points
              .filter(([x, y]) => Number.isFinite(y) && (!logY || y > 0) && x >= x0 && x <= x1)
              .map(([x, y]) => `${sx(x).toFixed(1)},${Math.max(pad.top - 4, Math.min(height - pad.bottom + 4, sy(y))).toFixed(1)}`)
              .join(' ')}
          />
        ))}
        {hover !== null ? (
          <line x1={sx(hover)} x2={sx(hover)} y1={pad.top} y2={height - pad.bottom} stroke="var(--ink-muted)" strokeWidth="1" />
        ) : null}
      </svg>
      {series.length > 1 ? (
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {series.map((s) => (
            <li key={s.name} className="inline-flex items-center gap-1.5">
              <svg aria-hidden="true" width="18" height="6">
                <line x1="0" x2="18" y1="3" y2="3" stroke={seriesColor(s.color)} strokeWidth="2" strokeDasharray={s.dashed ? '5 3' : undefined} />
              </svg>
              {s.name}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-1 min-h-5 font-mono text-xs text-muted" aria-live="polite">
        {readout
          ? readout
              .filter((r) => r.point)
              .map((r) => `${series.length > 1 ? `${r.name}: ` : ''}${xLabel.split(' (')[0]} ${fmt(r.point![0])} → ${fmt(r.point![1])}`)
              .join('   ')
          : ''}
      </p>
    </figure>
  );
}

/** Deterministic pseudo-random numbers, so an animation looks the same for everyone. */
export function seeded(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
}
