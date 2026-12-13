'use client';

import { useEffect, useRef } from 'react';
import { readTokens, useThemeKey } from '@/lib/use-theme-key';

export type ChartTokens = Record<'ink' | 'ink-muted' | 'line' | 'surface' | 'series-1' | 'series-2', string>;

interface PlotlyChartProps {
  /** Text alternative describing what the chart shows. */
  label: string;
  height?: number;
  /** Builds traces and layout from the current theme colors. */
  build: (tokens: ChartTokens) => { data: Record<string, unknown>[]; layout: Record<string, unknown> };
}

type PlotlyModule = typeof import('plotly.js-basic-dist-min');

/**
 * Thin wrapper around Plotly: loads the library on demand, applies the app's
 * recessive axis and grid styling and redraws when the theme changes.
 */
export function PlotlyChart({ label, height = 300, build }: PlotlyChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const plotlyRef = useRef<PlotlyModule | null>(null);
  const theme = useThemeKey();

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let cancelled = false;

    void import('plotly.js-basic-dist-min').then((imported) => {
      if (cancelled) return;
      const Plotly = ((imported as { default?: PlotlyModule }).default ?? imported) as PlotlyModule;
      plotlyRef.current = Plotly;
      const tokens = readTokens(['ink', 'ink-muted', 'line', 'surface', 'series-1', 'series-2']);
      const { data, layout } = build(tokens);
      const axis = {
        gridcolor: tokens.line,
        linecolor: tokens.line,
        zerolinecolor: tokens.line,
        tickfont: { color: tokens['ink-muted'], size: 12 },
        title: { font: { color: tokens['ink-muted'], size: 12 } },
      };
      const merged = {
        height,
        margin: { l: 64, r: 16, t: 12, b: 48 },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'IBM Plex Sans, system-ui, sans-serif', color: tokens.ink, size: 13 },
        hoverlabel: { bgcolor: tokens.surface, bordercolor: tokens.line, font: { color: tokens.ink } },
        showlegend: false,
        ...layout,
        xaxis: mergeAxis(axis, layout.xaxis),
        yaxis: mergeAxis(axis, layout.yaxis),
      };
      void Plotly.react(element, data, merged, { displayModeBar: false, responsive: true });
    });

    return () => {
      cancelled = true;
    };
  }, [build, height, theme]);

  useEffect(() => {
    const element = ref.current;
    return () => {
      if (element) plotlyRef.current?.purge(element);
    };
  }, []);

  return <div ref={ref} role="img" aria-label={label} style={{ minHeight: height }} className="w-full" />;
}

function mergeAxis(base: Record<string, unknown>, override: unknown): Record<string, unknown> {
  const extra = (override ?? {}) as Record<string, unknown>;
  const title = typeof extra.title === 'string' ? { text: extra.title } : ((extra.title ?? {}) as Record<string, unknown>);
  return { ...base, ...extra, title: { ...(base.title as Record<string, unknown>), ...title } };
}
