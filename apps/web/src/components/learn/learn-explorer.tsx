'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  accessLevelLabels,
  entityTypeLabels,
  filterGraph,
  prerequisiteLevels,
  prerequisitesOf,
  relationTypeLabels,
  unlockedBy,
  type EntityType,
  type GraphNeighborhood,
  type Lang,
  type GraphNode,
  type ProgressStatus,
} from '@research-atlas/domain';
import { EmptyState, ProgressPill, ReviewNote, Tag } from '../ui/status';
import { GraphCanvas } from './graph-canvas';

type View = 'map' | 'list';

const TEXT = {
  en: {
    centeredOn: 'Centered on',
    allConcepts: 'All concepts',
    reach: 'Reach',
    reachValue: (value: '1' | '2') => (value === '1' ? '1 link away' : '2 links away'),
    view: 'View',
    map: 'Map',
    list: 'List',
    filterByType: 'Filter by type',
    show: 'Show',
    topic: 'Topic',
    any: 'Any',
    truncated: (n: number) => `Showing the first ${n} concepts. Center the map on a concept to see a complete neighborhood.`,
    noneShared: 'No concepts are shared with you here',
    noneMatch: 'No concepts match these filters',
    noneSharedHelp: 'Concepts appear when a workspace curator adds them and shares them with your role.',
    noneMatchHelp: 'Clear the filters to see the whole neighborhood again.',
    caption: 'Concepts in this neighborhood, ordered from foundations to advanced topics',
    concept: 'Concept',
    type: 'Type',
    requires: 'Requires',
    lessons: 'Lessons',
    mapCenter: 'map center',
    noPrerequisite: 'No prerequisite',
    prerequisitesOnly: 'Prerequisite links only',
    clearFilters: 'Clear filters',
    noLessonYet: 'No lesson yet',
    details: 'Concept details',
    selectHint: (onMap: boolean) =>
      `Select a concept ${onMap ? 'on the map' : 'in the list'} to see what it requires, what it leads to and which lessons teach it.`,
    close: 'Close concept details',
    noPrerequisiteHere: 'No prerequisite in this neighborhood.',
    leadsTo: 'Leads to',
    leadsToNone: 'Nothing in this neighborhood builds on it yet.',
    otherLinks: 'Other links',
    lessonsNone: 'No lesson teaches this concept yet.',
    sharedWith: (who: string) => `Shared with: ${who}`,
    demoRecord: 'Synthetic demo record',
    center: 'Center the map here',
    edit: 'Edit concept and links',
    open: 'Open concept page',
    types: entityTypeLabels as Partial<Record<EntityType, string>>,
  },
  es: {
    centeredOn: 'Centrado en',
    allConcepts: 'Todos los conceptos',
    reach: 'Alcance',
    reachValue: (value: '1' | '2') => (value === '1' ? 'A 1 enlace' : 'A 2 enlaces'),
    view: 'Vista',
    map: 'Mapa',
    list: 'Lista',
    filterByType: 'Filtrar por tipo',
    show: 'Mostrar',
    topic: 'Tema',
    any: 'Cualquiera',
    truncated: (n: number) => `Se muestran los primeros ${n} conceptos. Centra el mapa en un concepto para ver un vecindario completo.`,
    noneShared: 'No hay conceptos compartidos contigo aquí',
    noneMatch: 'Ningún concepto coincide con estos filtros',
    noneSharedHelp: 'Los conceptos aparecen cuando un curador del espacio los agrega y los comparte con tu rol.',
    noneMatchHelp: 'Quita los filtros para volver a ver todo el vecindario.',
    caption: 'Conceptos de este vecindario, de los fundamentos a los temas avanzados',
    concept: 'Concepto',
    type: 'Tipo',
    requires: 'Requiere',
    lessons: 'Lecciones',
    mapCenter: 'centro del mapa',
    noPrerequisite: 'Sin requisitos',
    prerequisitesOnly: 'Solo enlaces de requisito',
    clearFilters: 'Quitar los filtros',
    noLessonYet: 'Aún sin lección',
    details: 'Detalles del concepto',
    selectHint: (onMap: boolean) =>
      `Elige un concepto ${onMap ? 'en el mapa' : 'en la lista'} para ver qué requiere, a qué lleva y qué lecciones lo enseñan.`,
    close: 'Cerrar los detalles del concepto',
    noPrerequisiteHere: 'No tiene requisitos en este vecindario.',
    leadsTo: 'Lleva a',
    leadsToNone: 'Todavía nada en este vecindario se apoya en él.',
    otherLinks: 'Otros enlaces',
    lessonsNone: 'Todavía ninguna lección enseña este concepto.',
    sharedWith: (who: string) => `Compartido con: ${who}`,
    demoRecord: 'Registro sintético de demostración',
    center: 'Centrar el mapa aquí',
    edit: 'Editar el concepto y sus enlaces',
    open: 'Abrir la página del concepto',
    types: { concept: 'Concepto', method: 'Método', software: 'Software y herramientas', material: 'Material o sistema' } as Partial<
      Record<EntityType, string>
    >,
  },
};
type Reach = '1' | '2' | 'all';

interface LearnExplorerProps {
  graph: GraphNeighborhood;
  /** Every concept the user can read, for the "centered on" selector. */
  concepts: { id: string; title: string }[];
  lessonProgress: Record<string, ProgressStatus>;
  view: View;
  reach: Reach;
  /** Show the curator entry points. The server decides what a curator may do. */
  canCurate: boolean;
  lang?: Lang;
}

function nodeProgress(node: GraphNode, lessonProgress: Record<string, ProgressStatus>): ProgressStatus | 'no_lesson' {
  if (node.lessons.length === 0) return 'no_lesson';
  const statuses = node.lessons.map((lesson) => lessonProgress[lesson.id] ?? 'not_started');
  if (statuses.every((status) => status === 'completed')) return 'completed';
  if (statuses.some((status) => status !== 'not_started')) return 'in_progress';
  return 'not_started';
}

export function LearnExplorer({ graph, concepts, lessonProgress, view, reach, canCurate, lang = 'en' }: LearnExplorerProps) {
  const t = TEXT[lang];
  const router = useRouter();
  const [types, setTypes] = useState<EntityType[]>([]);
  const [tag, setTag] = useState('');
  const [prerequisitesOnly, setPrerequisitesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLHeadingElement>(null);

  const availableTypes = useMemo(() => [...new Set(graph.nodes.map((node) => node.type))].sort(), [graph.nodes]);
  const availableTags = useMemo(() => [...new Set(graph.nodes.flatMap((node) => node.tags))].sort(), [graph.nodes]);

  const filtered = useMemo(
    () =>
      filterGraph(graph, {
        types,
        tags: tag ? [tag] : [],
        relationTypes: prerequisitesOnly ? ['requires'] : [],
      }),
    [graph, types, tag, prerequisitesOnly],
  );

  const progressByNode = useMemo(
    () => Object.fromEntries(graph.nodes.map((node) => [node.id, nodeProgress(node, lessonProgress)])),
    [graph.nodes, lessonProgress],
  );

  const ordered = useMemo(() => {
    const levels = prerequisiteLevels(filtered.nodes.map((node) => node.id), filtered.edges);
    return [...filtered.nodes].sort(
      (a, b) => (levels.get(a.id) ?? 0) - (levels.get(b.id) ?? 0) || a.title.localeCompare(b.title),
    );
  }, [filtered]);

  const selected = filtered.nodes.find((node) => node.id === selectedId) ?? null;

  // Move focus to the detail panel when a concept is opened, so keyboard and
  // screen reader users land on the new content.
  useEffect(() => {
    if (selectedId) detailRef.current?.focus();
  }, [selectedId]);

  function navigate(next: { focus?: string | null; reach?: Reach; view?: View }) {
    const params = new URLSearchParams();
    const focus = next.focus === undefined ? graph.focus : next.focus;
    const nextReach = next.reach ?? reach;
    if (focus && nextReach !== 'all') params.set('focus', focus);
    params.set('reach', nextReach);
    params.set('view', next.view ?? view);
    router.replace(`/learn?${params.toString()}`, { scroll: false });
  }

  const hasFilters = types.length > 0 || tag !== '' || prerequisitesOnly;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div>
          <label htmlFor="focus-select" className="block text-sm font-medium">
            {t.centeredOn}
          </label>
          <select
            id="focus-select"
            className="field mt-1 w-64 max-w-full"
            value={reach === 'all' ? '' : (graph.focus ?? '')}
            onChange={(event) => navigate({ focus: event.target.value || null, reach: event.target.value ? (reach === 'all' ? '2' : reach) : 'all' })}
          >
            <option value="">{t.allConcepts}</option>
            {concepts.map((concept) => (
              <option key={concept.id} value={concept.id}>
                {concept.title}
              </option>
            ))}
          </select>
        </div>

        <fieldset disabled={reach === 'all'}>
          <legend className="text-sm font-medium">{t.reach}</legend>
          <div className="mt-1 flex gap-1">
            {(['1', '2'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`btn ${reach === value ? 'btn-primary' : ''}`}
                aria-pressed={reach === value}
                onClick={() => navigate({ reach: value })}
              >
                {t.reachValue(value)}
              </button>
            ))}
          </div>
        </fieldset>

        <div role="group" aria-label={t.view} className="ml-auto flex gap-1">
          {(['map', 'list'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`btn ${view === value ? 'btn-primary' : ''}`}
              aria-pressed={view === value}
              onClick={() => navigate({ view: value })}
            >
              {value === 'map' ? t.map : t.list}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <legend className="sr-only">{t.filterByType}</legend>
          <span className="text-muted" aria-hidden="true">
            {t.show}
          </span>
          {availableTypes.map((type) => (
            <label key={type} className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={types.length === 0 || types.includes(type)}
                onChange={(event) => {
                  const current = types.length === 0 ? availableTypes : types;
                  const next = event.target.checked ? [...current, type] : current.filter((t) => t !== type);
                  setTypes(next.length === availableTypes.length ? [] : next);
                }}
              />
              {t.types[type] ?? type}
            </label>
          ))}
        </fieldset>
        <label className="inline-flex items-center gap-2">
          <span className="text-muted">{t.topic}</span>
          <select className="field w-auto" value={tag} onChange={(event) => setTag(event.target.value)}>
            <option value="">{t.any}</option>
            {availableTags.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-1.5">
          <input type="checkbox" checked={prerequisitesOnly} onChange={(event) => setPrerequisitesOnly(event.target.checked)} />
          {t.prerequisitesOnly}
        </label>
        {hasFilters ? (
          <button
            type="button"
            className="link"
            onClick={() => {
              setTypes([]);
              setTag('');
              setPrerequisitesOnly(false);
            }}
          >
            {t.clearFilters}
          </button>
        ) : null}
      </div>

      {graph.truncated ? (
        <p className="mt-3 rounded-md border border-warn bg-warn-soft px-3 py-2 text-sm text-warn">
          {t.truncated(graph.nodes.length)}
        </p>
      ) : null}

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {filtered.nodes.length === 0 ? (
            <EmptyState title={graph.nodes.length === 0 ? t.noneShared : t.noneMatch}>
              {graph.nodes.length === 0 ? t.noneSharedHelp : t.noneMatchHelp}
            </EmptyState>
          ) : view === 'map' ? (
            <GraphCanvas
              nodes={filtered.nodes}
              edges={filtered.edges}
              focusId={graph.focus}
              selectedId={selected?.id ?? null}
              progressByNode={progressByNode}
              onSelect={setSelectedId}
              lang={lang}
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="w-full min-w-[640px] text-left text-sm" data-testid="concept-list">
                <caption className="sr-only">
                  {t.caption}
                </caption>
                <thead className="border-b border-line-strong text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      {t.concept}
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      {t.type}
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      {t.requires}
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      {t.lessons}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ordered.map((node) => {
                    const requires = prerequisitesOf(node.id, filtered);
                    const progress = progressByNode[node.id] ?? 'no_lesson';
                    return (
                      <tr key={node.id} className={node.id === selected?.id ? 'bg-accent-soft' : undefined}>
                        <th scope="row" className="px-4 py-3 align-top font-normal">
                          <button type="button" className="link text-left font-medium" onClick={() => setSelectedId(node.id)}>
                            {node.title}
                          </button>
                          {node.id === graph.focus ? <span className="ml-2 text-xs text-muted">{t.mapCenter}</span> : null}
                        </th>
                        <td className="px-4 py-3 align-top text-muted">{t.types[node.type] ?? node.type}</td>
                        <td className="px-4 py-3 align-top">
                          {requires.length ? requires.map((link) => link.node.title).join('; ') : <span className="text-muted">{t.noPrerequisite}</span>}
                        </td>
                        <td className="px-4 py-3 align-top">
                          {node.lessons.length ? (
                            <ul className="space-y-1.5">
                              {node.lessons.map((lesson) => (
                                <li key={lesson.id} className="flex flex-wrap items-center gap-2">
                                  <Link href={`/learn/lessons/${lesson.slug}`} className="link">
                                    {lesson.title}
                                  </Link>
                                  {progress !== 'no_lesson' ? <ProgressPill status={lessonProgress[lesson.id] ?? 'not_started'} lang={lang} /> : null}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-muted">{t.noLessonYet}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside aria-label={t.details} className="min-w-0">
          {selected ? (
            <ConceptDetail
              node={selected}
              graph={filtered}
              isFocus={selected.id === graph.focus && reach !== 'all'}
              lessonProgress={lessonProgress}
              canCurate={canCurate}
              lang={lang}
              headingRef={detailRef}
              onSelect={setSelectedId}
              onCenter={() => navigate({ focus: selected.id, reach: reach === 'all' ? '2' : reach })}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-sm text-muted">
              {t.selectHint(view === 'map')}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

interface ConceptDetailProps {
  node: GraphNode;
  graph: Pick<GraphNeighborhood, 'nodes' | 'edges'>;
  isFocus: boolean;
  lessonProgress: Record<string, ProgressStatus>;
  canCurate: boolean;
  lang: Lang;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onSelect: (id: string) => void;
  onCenter: () => void;
  onClose: () => void;
}

function ConceptDetail({ node, graph, isFocus, lessonProgress, canCurate, lang, headingRef, onSelect, onCenter, onClose }: ConceptDetailProps) {
  const t = TEXT[lang];
  const requires = prerequisitesOf(node.id, graph);
  const leadsTo = unlockedBy(node.id, graph);
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const otherLinks = graph.edges
    .filter((edge) => edge.type !== 'requires' && (edge.source === node.id || edge.target === node.id))
    .flatMap((edge) => {
      const source = byId.get(edge.source);
      const target = byId.get(edge.target);
      return source && target ? [{ edge, source, target }] : [];
    });

  return (
    <div
      className="panel p-4 xl:sticky xl:top-20"
      data-testid="concept-detail"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 ref={headingRef} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none">
          {node.title}
        </h3>
        <button type="button" className="btn btn-quiet -mt-1 -mr-2" aria-label={t.close} onClick={onClose}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <p className="mt-0.5 text-sm text-muted">{t.types[node.type] ?? node.type}</p>
      <p className="mt-3 text-[0.95rem]">{node.summary}</p>
      {node.tags.length ? (
        <p className="mt-3 flex flex-wrap gap-1.5">
          {node.tags.map((tag) => (
            <Tag key={tag}>{tag}</Tag>
          ))}
        </p>
      ) : null}

      <DetailList title={t.requires} empty={t.noPrerequisiteHere}>
        {requires.map((link) => (
          <li key={link.node.id}>
            <button type="button" className="link text-left" onClick={() => onSelect(link.node.id)}>
              {link.node.title}
            </button>
            {link.rationale ? <span className="block text-sm text-muted">{link.rationale}</span> : null}
          </li>
        ))}
      </DetailList>

      <DetailList title={t.leadsTo} empty={t.leadsToNone}>
        {leadsTo.map((link) => (
          <li key={link.node.id}>
            <button type="button" className="link text-left" onClick={() => onSelect(link.node.id)}>
              {link.node.title}
            </button>
          </li>
        ))}
      </DetailList>

      {otherLinks.length ? (
        <DetailList title={t.otherLinks} empty="">
          {otherLinks.map(({ edge, source, target }) => (
            <li key={edge.id}>
              {source.title} {relationTypeLabels[edge.type]} {target.title}.
              {edge.rationale ? <span className="block text-sm text-muted">{edge.rationale}</span> : null}
            </li>
          ))}
        </DetailList>
      ) : null}

      <DetailList title={t.lessons} empty={t.lessonsNone}>
        {node.lessons.map((lesson) => (
          <li key={lesson.id} className="flex flex-wrap items-center gap-2">
            <Link href={`/learn/lessons/${lesson.slug}`} className="link">
              {lesson.title}
            </Link>
            <ProgressPill status={lessonProgress[lesson.id] ?? 'not_started'} lang={lang} />
          </li>
        ))}
      </DetailList>

      <div className="mt-4 space-y-1 border-t border-line pt-3">
        <p>
          <ReviewNote status={node.reviewStatus} reviewedAt={node.reviewedAt} reviewedByName={node.reviewedByName} />
        </p>
        <p className="text-xs text-muted">{t.sharedWith(accessLevelLabels[node.access].toLowerCase())}</p>
        {node.isDemo ? <p className="text-xs text-muted">{t.demoRecord}</p> : null}
      </div>

      {isFocus ? null : (
        <button type="button" className="btn mt-4 w-full" onClick={onCenter}>
          {t.center}
        </button>
      )}
      <Link href={`/learn/concepts/${node.id}`} className="link mt-3 block text-sm">
        {canCurate ? t.edit : t.open}
      </Link>
    </div>
  );
}

function DetailList({ title, empty, children }: { title: string; empty: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      {items.length ? <ul className="mt-1.5 space-y-2 text-[0.95rem]">{children}</ul> : <p className="mt-1 text-sm text-muted">{empty}</p>}
    </div>
  );
}
