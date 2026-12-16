'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ATOM,
  Caption,
  Choice,
  LinePlot,
  PlayControls,
  Scene,
  Slider,
  tr,
  useAnimationClock,
  usePlaying,
  type FigureProps,
} from '../figure-kit';

export function SolvationFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <SolvationLab lang={lang} /> : <SolvationConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: the same ion in a dilute electrolyte, a high-concentration one and
// a localized high-concentration one (with a non-coordinating diluent).
// ---------------------------------------------------------------------------

type Regime = 'dilute' | 'hce' | 'lhce';
type Kind = 'li' | 'solvent' | 'anion' | 'diluent';
interface Item {
  kind: Kind;
  x: number;
  y: number;
  /** Members of a first shell wobble around their ion; free molecules drift. */
  bound: boolean;
  phase: number;
}

const W = 640;
const H = 320;

function shell(cx: number, cy: number, members: Kind[], phase: number): Item[] {
  const items: Item[] = [{ kind: 'li', x: cx, y: cy, bound: true, phase }];
  members.forEach((kind, index) => {
    const angle = (index / members.length) * Math.PI * 2 + phase;
    items.push({ kind, x: cx + Math.cos(angle) * 30, y: cy + Math.sin(angle) * 30, bound: true, phase: phase + index });
  });
  return items;
}

function layout(regime: Regime): Item[] {
  if (regime === 'dilute') {
    // Solvent-separated ion pairs: four solvent molecules around each Li+, anions free in solution.
    const items = [
      ...shell(140, 110, ['solvent', 'solvent', 'solvent', 'solvent'], 0.2),
      ...shell(330, 210, ['solvent', 'solvent', 'solvent', 'solvent'], 1.1),
      ...shell(500, 100, ['solvent', 'solvent', 'solvent', 'solvent'], 2.3),
    ];
    const free: [Kind, number, number][] = [
      ['anion', 250, 70], ['anion', 520, 250], ['anion', 120, 250],
      ['solvent', 240, 150], ['solvent', 420, 60], ['solvent', 600, 180], ['solvent', 60, 170], ['solvent', 420, 280], ['solvent', 220, 290], ['solvent', 590, 40],
    ];
    return [...items, ...free.map(([kind, x, y], i) => ({ kind, x, y, bound: false, phase: i * 0.7 }))];
  }
  // Anion-rich shells: contact ion pairs and aggregates bridged by anions.
  const clusters = (positions: [number, number][]) =>
    positions.flatMap(([x, y], index) => shell(x, y, ['anion', 'anion', 'solvent', 'anion'], index * 0.9));
  if (regime === 'hce') {
    return [
      ...clusters([[120, 90], [190, 200], [330, 110], [420, 230], [540, 120], [580, 260], [270, 290]]),
    ];
  }
  // LHCE: the same anion-rich clusters, spread out by a diluent that does not coordinate Li+.
  const diluent: [number, number][] = [
    [60, 40], [250, 40], [430, 40], [600, 40], [60, 280], [300, 300], [460, 300], [620, 290], [240, 170], [420, 170], [600, 190], [40, 160],
  ];
  return [
    ...clusters([[140, 110], [340, 110], [520, 230], [160, 240]]),
    ...diluent.map(([x, y], i) => ({ kind: 'diluent' as const, x, y, bound: false, phase: i * 0.5 })),
  ];
}

const STATS: Record<Regime, { anions: string; solvent: string; free: string }> = {
  dilute: { anions: '0', solvent: '4', free: 'many' },
  hce: { anions: '≈ 3', solvent: '≈ 1', free: 'none' },
  lhce: { anions: '≈ 3', solvent: '≈ 1', free: 'none' },
};

function Molecule({ item, t }: { item: Item; t: number }) {
  const wobble = item.bound ? 2.5 : 6;
  const x = item.x + Math.sin(t * 1.3 + item.phase) * wobble;
  const y = item.y + Math.cos(t * 1.1 + item.phase * 1.7) * wobble;
  if (item.kind === 'li') {
    return (
      <g transform={`translate(${x} ${y})`}>
        <circle r="10" fill={ATOM.Li} stroke="var(--surface)" strokeWidth="1.5" />
        <text y="4" textAnchor="middle" fontSize="10" fontWeight="600" fill="#fff">
          Li⁺
        </text>
      </g>
    );
  }
  if (item.kind === 'anion') {
    // A sulfonylimide anion, drawn as N bridging two S atoms with F ends.
    return (
      <g transform={`translate(${x} ${y}) rotate(${(item.phase * 57) % 360})`}>
        <line x1="-10" x2="10" y1="0" y2="0" stroke="var(--ink-muted)" strokeWidth="1.5" />
        <circle cx="-10" r="5" fill={ATOM.S} />
        <circle cx="10" r="5" fill={ATOM.S} />
        <circle r="4" fill={ATOM.N} />
        <circle cx="-16" cy="-4" r="3" fill={ATOM.F} />
        <circle cx="16" cy="4" r="3" fill={ATOM.F} />
        <text y="-9" textAnchor="middle" fontSize="8" fill="var(--ink)">
          −
        </text>
      </g>
    );
  }
  if (item.kind === 'diluent') {
    return (
      <g transform={`translate(${x} ${y}) rotate(${(item.phase * 40) % 180})`} opacity="0.85">
        <line x1="-14" x2="14" y1="0" y2="0" stroke="var(--ink-muted)" strokeWidth="1.5" />
        {[-14, -5, 5, 14].map((cx) => (
          <circle key={cx} cx={cx} r="4" fill={ATOM.C} />
        ))}
        {[-14, -5, 5, 14].map((cx) => (
          <circle key={`f${cx}`} cx={cx} cy={cx % 2 ? -6 : 6} r="3" fill={ATOM.F} />
        ))}
      </g>
    );
  }
  // An ether or carbonate solvent molecule: oxygen pointing to the ion when bound.
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="5" fill={ATOM.O} />
      <circle cx="-8" cy="3" r="4.5" fill={ATOM.C} />
      <circle cx="8" cy="3" r="4.5" fill={ATOM.C} />
    </g>
  );
}

function SolvationConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [regime, setRegime] = useState<Regime>('dilute');
  const [playing, setPlaying] = usePlaying();
  const [t, setT] = useState(0);
  const sceneRef = useRef<SVGSVGElement>(null);
  useAnimationClock(playing, (dt) => setT((value) => value + dt), sceneRef);
  const items = useMemo(() => layout(regime), [regime]);
  const stats = STATS[regime];

  const names: Record<Regime, string> = {
    dilute: tr(lang, 'Dilute (about 1 M)', 'Diluido (cerca de 1 M)'),
    hce: tr(lang, 'High concentration', 'Alta concentración'),
    lhce: tr(lang, 'Localized high concentration', 'Alta concentración localizada'),
  };
  const explain: Record<Regime, string> = {
    dilute: tr(
      lang,
      'Each lithium ion is wrapped by solvent molecules. The anions float freely. At the anode, mostly solvent arrives and is reduced, which tends to give an organic SEI.',
      'Cada ion de litio está envuelto por moléculas de disolvente. Los aniones flotan libres. Al ánodo llega sobre todo disolvente, que se reduce y tiende a dar una SEI orgánica.',
    ),
    hce: tr(
      lang,
      'There is not enough solvent to go around. Anions enter the first shell and bridge several ions into clusters. Reduced anions give an inorganic, LiF-rich SEI. The liquid is viscous and expensive.',
      'No alcanza el disolvente para todos. Los aniones entran en la primera capa y unen varios iones en cúmulos. Los aniones reducidos dan una SEI inorgánica, rica en LiF. El líquido es viscoso y caro.',
    ),
    lhce: tr(
      lang,
      'A diluent that hardly coordinates lithium spreads the same anion-rich clusters apart. The local structure of a concentrated electrolyte is kept, while viscosity and cost go down.',
      'Un diluyente que casi no coordina al litio separa esos mismos cúmulos ricos en aniones. Se conserva la estructura local de un electrolito concentrado y bajan la viscosidad y el costo.',
    ),
  };

  return (
    <div>
      <div className="mb-3">
        <Choice
          label={tr(lang, 'Electrolyte', 'Electrolito')}
          value={regime}
          onChange={setRegime}
          options={(['dilute', 'hce', 'lhce'] as const).map((value) => ({ value, label: names[value] }))}
        />
      </div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(lang, `Animation of a ${names[regime].toLowerCase()} electrolyte. ${explain[regime]}`, `Animación de un electrolito: ${names[regime].toLowerCase()}. ${explain[regime]}`)}
      >
        {items.map((item, index) => (
          <Molecule key={`${regime}-${index}`} item={item} t={t} />
        ))}
      </Scene>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} />
        <dl className="grid grid-cols-3 gap-x-5 text-sm">
          <dt className="text-muted">{tr(lang, 'Anions per Li⁺ shell', 'Aniones por capa de Li⁺')}</dt>
          <dt className="text-muted">{tr(lang, 'Solvent per Li⁺ shell', 'Disolvente por capa de Li⁺')}</dt>
          <dt className="text-muted">{tr(lang, 'Free solvent', 'Disolvente libre')}</dt>
          <dd className="font-mono">{stats.anions}</dd>
          <dd className="font-mono">{stats.solvent}</dd>
          <dd className="font-mono">{stats.free === 'many' ? tr(lang, 'plenty', 'mucho') : tr(lang, 'almost none', 'casi nada')}</dd>
        </dl>
      </div>
      <Caption>{explain[regime]}</Caption>
      <Caption>
        {tr(
          lang,
          'Legend: purple, Li⁺; red–gray, solvent (oxygen binds the ion); yellow–blue–green, the anion; gray chains with green fluorine, the diluent. Counts are illustrative.',
          'Clave: morado, Li⁺; rojo y gris, disolvente (el oxígeno se une al ion); amarillo, azul y verde, el anión; cadenas grises con flúor verde, el diluyente. Las cuentas son ilustrativas.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: a model g(r) and its running coordination number.
// ---------------------------------------------------------------------------

/** A model Li–O radial distribution function: a first peak at r0 (nm) on a hard core, then a dip and the bulk. */
export function modelRdf(r: number, r0: number, height: number, width: number): number {
  const core = 1 / (1 + Math.exp(-(r - (r0 - 3 * width)) / (width / 3)));
  const peak = height * Math.exp(-((r - r0) ** 2) / (2 * width * width));
  const dip = 0.75 * Math.exp(-((r - (r0 + 0.13)) ** 2) / (2 * 0.03 * 0.03));
  return core * (1 + peak - dip);
}

function SolvationLab({ lang }: { lang: FigureProps['lang'] }) {
  const [r0, setR0] = useState(0.205);
  const [height, setHeight] = useState(9);
  const [width, setWidth] = useState(0.012);
  const [rho, setRho] = useState(20);

  const { rdf, running, rMin, cn } = useMemo(() => {
    const dr = 0.001;
    const rdf: [number, number][] = [];
    const running: [number, number][] = [];
    let integral = 0;
    let previous = 0;
    for (let r = 0; r <= 0.6 + 1e-9; r += dr) {
      const g = modelRdf(r, r0, height, width);
      integral += 4 * Math.PI * rho * ((g * r * r + previous) / 2) * dr;
      previous = g * r * r;
      rdf.push([r * 10, g]);
      running.push([r * 10, integral]);
    }
    // First minimum after the first peak.
    let iMin = rdf.findIndex(([r]) => r > r0 * 10);
    while (iMin + 1 < rdf.length && rdf[iMin + 1]![1] <= rdf[iMin]![1]) iMin += 1;
    const rMin = rdf[iMin]![0] / 10;
    return { rdf, running, rMin, cn: running[iMin]![1] };
  }, [r0, height, width, rho]);

  const markerLabel = tr(lang, `first minimum ${(rMin * 10).toFixed(2)} Å`, `primer mínimo ${(rMin * 10).toFixed(2)} Å`);
  const rMinA = rMin * 10;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Peak position r₀', 'Posición del pico r₀')} value={r0} min={0.18} max={0.24} step={0.001} onChange={setR0} format={(v) => `${(v * 10).toFixed(2)} Å`} />
        <Slider label={tr(lang, 'Peak height', 'Altura del pico')} value={height} min={2} max={20} step={0.5} onChange={setHeight} format={(v) => v.toFixed(1)} />
        <Slider label={tr(lang, 'Peak width', 'Ancho del pico')} value={width} min={0.006} max={0.025} step={0.001} onChange={setWidth} format={(v) => `${(v * 10).toFixed(2)} Å`} />
        <Slider label={tr(lang, 'Oxygen density ρ', 'Densidad de oxígeno ρ')} value={rho} min={5} max={40} step={1} onChange={setRho} format={(v) => `${v} nm⁻³`} />
      </div>
      <LinePlot
        series={[{ name: 'g(r)', points: rdf }]}
        xLabel={tr(lang, 'distance r (Å)', 'distancia r (Å)')}
        yLabel="g(r)"
        markers={[{ x: rMinA, label: markerLabel }]}
        height={210}
        label={tr(lang, 'Model radial distribution function of oxygen around lithium.', 'Función de distribución radial modelo del oxígeno alrededor del litio.')}
      />
      <LinePlot
        series={[{ name: 'n(r)', points: running, color: 2 }]}
        xLabel={tr(lang, 'distance r (Å)', 'distancia r (Å)')}
        yLabel={tr(lang, 'neighbors n(r)', 'vecinos n(r)')}
        markers={[{ x: rMinA, label: `n = ${cn.toFixed(2)}` }]}
        height={210}
        label={tr(lang, `Running coordination number. At the first minimum it is ${cn.toFixed(2)}.`, `Número de coordinación acumulado. En el primer mínimo vale ${cn.toFixed(2)}.`)}
      />
      <Caption>
        {tr(
          lang,
          `Coordination number at the first minimum: ${cn.toFixed(2)} oxygen atoms. A taller or wider peak, or a denser liquid, adds neighbors; moving the peak outward adds them too, because the shell at larger r has more room (the r² in the integral).`,
          `Número de coordinación en el primer mínimo: ${cn.toFixed(2)} átomos de oxígeno. Un pico más alto o más ancho, o un líquido más denso, suma vecinos; alejar el pico también, porque a mayor r la capa tiene más espacio (el r² de la integral).`,
        )}
      </Caption>
    </div>
  );
}
