'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Core } from 'cytoscape';
import {
  layoutByPrerequisites,
  type GraphEdge,
  type GraphNode,
  type Lang,
  type ProgressStatus,
} from '@research-atlas/domain';
import { readTokens, useThemeKey } from '@/lib/use-theme-key';

interface GraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusId: string | null;
  selectedId: string | null;
  progressByNode: Record<string, ProgressStatus | 'no_lesson'>;
  onSelect: (id: string) => void;
  lang?: Lang;
}

const SHAPES: Partial<Record<GraphNode['type'], string>> = {
  concept: 'ellipse',
  method: 'round-rectangle',
  software: 'round-hexagon',
  material: 'cut-rectangle',
};

// Progress is written out in the node label so that it never depends on color
// or on glyphs the canvas font may lack.
const SUFFIX: Record<Lang, Record<ProgressStatus | 'no_lesson', string>> = {
  en: { completed: '\ncompleted', in_progress: '\nin progress', not_started: '', no_lesson: '' },
  es: { completed: '\ncompletado', in_progress: '\nen curso', not_started: '', no_lesson: '' },
};

const LEGEND: Record<Lang, string[]> = {
  en: [
    'Oval: concept',
    'Rectangle: method',
    'Hexagon: software',
    'Cut corners: material or system',
    'Tinted: has a lesson',
    'Dashed outline: no lesson yet',
    'Progress is written under the title',
    'Solid arrow: is a prerequisite for',
    'Dashed arrow: uses',
    'Dotted line: related',
  ],
  es: [
    'Óvalo: concepto',
    'Rectángulo: método',
    'Hexágono: software',
    'Esquinas cortadas: material o sistema',
    'Con color: tiene lección',
    'Contorno punteado: aún sin lección',
    'El avance se escribe bajo el título',
    'Flecha continua: es requisito de',
    'Flecha discontinua: usa',
    'Línea de puntos: relacionado',
  ],
};

/**
 * Prerequisite map drawn with Cytoscape.js. Foundations sit on the left and
 * each column is one prerequisite level further. The canvas is a visual aid
 * only: the list view carries the same information for keyboard and screen
 * reader use.
 */
export function GraphCanvas({ nodes, edges, focusId, selectedId, progressByNode, onSelect, lang = 'en' }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const onSelectRef = useRef(onSelect);
  const theme = useThemeKey();

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    let instance: Core | null = null;

    void import('cytoscape').then(({ default: cytoscape }) => {
      if (cancelled || !containerRef.current) return;
      const t = readTokens(['surface', 'ink', 'ink-muted', 'line-strong', 'accent', 'accent-soft', 'ok', 'ok-soft', 'warn', 'warn-soft', 'bg']);
      const positions = layoutByPrerequisites(nodes, edges, { column: 250, row: 104 });

      instance = cytoscape({
        container: containerRef.current,
        elements: [
          ...nodes.map((node) => ({
            group: 'nodes' as const,
            data: {
              id: node.id,
              label: `${node.title}${SUFFIX[lang][progressByNode[node.id] ?? 'no_lesson']}`,
              shape: SHAPES[node.type] ?? 'ellipse',
              progress: progressByNode[node.id] ?? 'no_lesson',
            },
            position: { x: positions.get(node.id)?.x ?? 0, y: positions.get(node.id)?.y ?? 0 },
            classes: node.id === focusId ? 'focus' : '',
          })),
          // `requires` is drawn from the prerequisite to what it unlocks, so the
          // map reads left to right in the order one would learn.
          ...edges.map((edge) => ({
            group: 'edges' as const,
            data:
              edge.type === 'requires'
                ? { id: edge.id, source: edge.target, target: edge.source, kind: edge.type }
                : { id: edge.id, source: edge.source, target: edge.target, kind: edge.type },
          })),
        ],
        layout: { name: 'preset', fit: true, padding: 36 },
        userZoomingEnabled: false,
        autoungrabify: true,
        boxSelectionEnabled: false,
        minZoom: 0.3,
        maxZoom: 2,
        style: [
          {
            selector: 'node',
            style: {
              shape: 'data(shape)' as never,
              width: 172,
              height: 64,
              'background-color': t.surface,
              'border-width': 1.5,
              'border-color': t['line-strong'],
              label: 'data(label)',
              color: t.ink,
              'font-family': 'IBM Plex Sans, system-ui, sans-serif',
              'font-size': 13,
              'text-wrap': 'wrap',
              'text-max-width': '138px',
              'text-valign': 'center',
              'text-halign': 'center',
            },
          },
          { selector: 'node[progress = "not_started"]', style: { 'background-color': t['accent-soft'], 'border-color': t.accent } },
          { selector: 'node[progress = "in_progress"]', style: { 'background-color': t['warn-soft'], 'border-color': t.warn } },
          { selector: 'node[progress = "completed"]', style: { 'background-color': t['ok-soft'], 'border-color': t.ok } },
          { selector: 'node[progress = "no_lesson"]', style: { 'border-style': 'dashed' } },
          { selector: 'node.focus', style: { 'border-width': 3.5 } },
          {
            selector: 'node:selected',
            style: { 'underlay-color': t.accent, 'underlay-opacity': 0.22, 'underlay-padding': 7, 'underlay-shape': 'round-rectangle' as never },
          },
          {
            selector: 'edge',
            style: {
              width: 1.5,
              'line-color': t['ink-muted'],
              'target-arrow-color': t['ink-muted'],
              'target-arrow-shape': 'triangle',
              'arrow-scale': 0.9,
              'curve-style': 'bezier',
            },
          },
          { selector: 'edge[kind = "uses"]', style: { 'line-style': 'dashed' } },
          { selector: 'edge[kind = "related_to"]', style: { 'line-style': 'dotted', 'target-arrow-shape': 'none' } },
        ],
      });

      instance.on('tap', 'node', (event) => onSelectRef.current(event.target.id()));
      cyRef.current = instance;
    });

    return () => {
      cancelled = true;
      instance?.destroy();
      cyRef.current = null;
    };
  }, [nodes, edges, focusId, progressByNode, theme, lang]);

  // Keep the canvas selection in step with the list and the detail panel.
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.nodes().unselect();
    if (selectedId) cy.getElementById(selectedId).select();
  }, [selectedId, nodes, theme]);

  // Tall enough for the fullest column, within sensible bounds.
  const height = useMemo(() => {
    const perColumn = new Map<number, number>();
    for (const position of layoutByPrerequisites(nodes, edges).values()) {
      perColumn.set(position.level, (perColumn.get(position.level) ?? 0) + 1);
    }
    return Math.min(860, Math.max(420, Math.max(0, ...perColumn.values()) * 108 + 72));
  }, [nodes, edges]);

  const zoom = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        role="img"
        aria-label={
          lang === 'es'
            ? `Mapa de conceptos con ${nodes.length} conceptos y ${edges.length} enlaces, los fundamentos a la izquierda. La vista de lista tiene la misma información en una tabla.`
            : `Concept map with ${nodes.length} concepts and ${edges.length} links, foundations on the left. The list view has the same information in a table.`
        }
        style={{ height }}
        className="w-full rounded-lg border border-line bg-surface"
        data-testid="concept-map"
      />
      <div className="absolute top-2 right-2 flex gap-1">
        <button type="button" className="btn" aria-label={lang === 'es' ? 'Acercar' : 'Zoom in'} onClick={() => zoom(1.25)}>
          +
        </button>
        <button type="button" className="btn" aria-label={lang === 'es' ? 'Alejar' : 'Zoom out'} onClick={() => zoom(0.8)}>
          −
        </button>
        <button type="button" className="btn" onClick={() => cyRef.current?.fit(undefined, 36)}>
          {lang === 'es' ? 'Ajustar' : 'Fit'}
        </button>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted" aria-label={lang === 'es' ? 'Clave del mapa' : 'Map legend'}>
        {LEGEND[lang].map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
