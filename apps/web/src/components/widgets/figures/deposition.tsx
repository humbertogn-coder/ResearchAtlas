'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ATOM,
  Caption,
  LinePlot,
  PlayControls,
  Scene,
  Slider,
  seeded,
  tr,
  useAnimationClock,
  usePlaying,
  useSimulation,
  type FigureProps,
} from '../figure-kit';

export function DepositionFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <DepositionLab lang={lang} /> : <DepositionConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: two cells side by side. Ions random-walk toward the electrode and
// stick where they touch the deposit. At a low rate, deposited atoms have time
// to move along the surface to a lower spot; at a high rate they stick where
// they land, and tips grow.
// ---------------------------------------------------------------------------

const COLS = 56;
const ROWS = 56;
const CELL = 5;
const PANEL = COLS * CELL;

interface Walker {
  x: number;
  y: number;
}
interface Cell {
  grid: Uint8Array;
  walkers: Walker[];
  deposited: number;
  spawn: number;
}

function newCell(): Cell {
  const grid = new Uint8Array(COLS * ROWS);
  for (let c = 0; c < COLS; c += 1) grid[(ROWS - 1) * COLS + c] = 1; // the electrode surface
  return { grid, walkers: [], deposited: 0, spawn: 0 };
}

const occupied = (cell: Cell, x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS && cell.grid[y * COLS + x] === 1;
const touching = (cell: Cell, x: number, y: number) =>
  occupied(cell, x + 1, y) || occupied(cell, x - 1, y) || occupied(cell, x, y + 1) || occupied(cell, x, y - 1);

function stepCell(cell: Cell, rand: () => number, rate: number, relax: number, dt: number) {
  cell.spawn += rate * dt;
  while (cell.spawn >= 1 && cell.walkers.length < 160) {
    cell.spawn -= 1;
    cell.walkers.push({ x: Math.floor(rand() * COLS), y: 0 });
  }
  const moves = Math.max(1, Math.round(dt * 240));
  for (let m = 0; m < moves; m += 1) {
    for (const w of cell.walkers) {
      if (w.y < 0) continue;
      const r = rand();
      // A random walk with a pull toward the electrode (migration in the field).
      const nx = r < 0.25 ? w.x - 1 : r < 0.5 ? w.x + 1 : w.x;
      const ny = r < 0.5 ? w.y : r < 0.85 ? w.y + 1 : w.y - 1;
      const x = (nx + COLS) % COLS;
      const y = Math.max(0, ny);
      if (!occupied(cell, x, y)) {
        w.x = x;
        w.y = y;
      }
      if (touching(cell, w.x, w.y)) {
        // Surface diffusion: look for a nearby site with more neighbors (lower and better bound).
        let bx = w.x;
        let by = w.y;
        for (let k = 0; k < relax; k += 1) {
          const candidates = [
            [bx - 1, by],
            [bx + 1, by],
            [bx, by + 1],
            [bx - 1, by + 1],
            [bx + 1, by + 1],
          ].filter(([cx, cy]) => !occupied(cell, cx!, cy!) && cx! >= 0 && cx! < COLS && cy! < ROWS && touching(cell, cx!, cy!));
          const lower = candidates.filter(([, cy]) => cy! > by);
          const pick = (lower.length ? lower : candidates)[Math.floor(rand() * (lower.length || candidates.length || 1))];
          if (!pick || (!lower.length && rand() < 0.5)) break;
          [bx, by] = pick as [number, number];
        }
        cell.grid[by * COLS + bx] = 1;
        cell.deposited += 1;
        w.y = -1;
      }
    }
    cell.walkers = cell.walkers.filter((w) => w.y >= 0);
  }
}

function roughness(cell: Cell): number {
  const heights: number[] = [];
  for (let c = 0; c < COLS; c += 1) {
    let h = 0;
    for (let r = 0; r < ROWS; r += 1) {
      if (cell.grid[r * COLS + c]) {
        h = ROWS - r;
        break;
      }
    }
    heights.push(h);
  }
  const mean = heights.reduce((a, b) => a + b, 0) / COLS;
  return Math.sqrt(heights.reduce((a, b) => a + (b - mean) ** 2, 0) / COLS);
}

function createWorld() {
  return { rand: seeded(11), slow: newCell(), fast: newCell(), t: 0 };
}
type World = ReturnType<typeof createWorld>;
const snapshot = (w: World) => ({
  t: w.t,
  slow: { grid: w.slow.grid.slice(), walkers: w.slow.walkers.map((p) => ({ ...p })), deposited: w.slow.deposited, rough: roughness(w.slow) },
  fast: { grid: w.fast.grid.slice(), walkers: w.fast.walkers.map((p) => ({ ...p })), deposited: w.fast.deposited, rough: roughness(w.fast) },
});

function Panel({ x0, cell, title }: { x0: number; cell: ReturnType<typeof snapshot>['slow']; title: string }) {
  const blocks: React.ReactNode[] = [];
  for (let r = 0; r < ROWS - 1; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (cell.grid[r * COLS + c]) blocks.push(<rect key={`${r}-${c}`} x={x0 + c * CELL} y={20 + r * CELL} width={CELL} height={CELL} fill={ATOM.Li} opacity="0.85" />);
    }
  }
  return (
    <g>
      <text x={x0 + PANEL / 2} y="14" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">
        {title}
      </text>
      <rect x={x0} y="20" width={PANEL} height={(ROWS - 1) * CELL} fill="var(--surface)" stroke="var(--line)" />
      <rect x={x0} y={20 + (ROWS - 1) * CELL} width={PANEL} height={CELL * 2} fill="var(--ink-muted)" />
      {blocks}
      {cell.walkers.map((w, index) => (
        <circle key={index} cx={x0 + w.x * CELL + CELL / 2} cy={20 + w.y * CELL + CELL / 2} r="2" fill={ATOM.Li} opacity="0.55" />
      ))}
    </g>
  );
}

function DepositionConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);
  useAnimationClock(
    playing,
    (dt) => {
      const w = sim.get();
      w.t += dt;
      stepCell(w.slow, w.rand, 24, 16, dt);
      stepCell(w.fast, w.rand, 90, 0, dt);
      if (w.fast.deposited > 900 || w.t > 60) Object.assign(w, createWorld());
      sim.publish();
    },
    sceneRef,
  );
  const s = sim.state;
  const W = PANEL * 2 + 40;
  const H = 20 + (ROWS + 1) * CELL + 6;
  return (
    <div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Two electrodes receiving lithium. Slow charging gives a flat deposit (roughness ${s.slow.rough.toFixed(1)}); fast charging gives branches (roughness ${s.fast.rough.toFixed(1)}).`,
          `Dos electrodos que reciben litio. La carga lenta da un depósito plano (rugosidad ${s.slow.rough.toFixed(1)}); la carga rápida da ramas (rugosidad ${s.fast.rough.toFixed(1)}).`,
        )}
      >
        <Panel x0={10} cell={s.slow} title={tr(lang, 'Slow charging', 'Carga lenta')} />
        <Panel x0={PANEL + 30} cell={s.fast} title={tr(lang, 'Fast charging', 'Carga rápida')} />
      </Scene>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset} />
        <dl className="grid grid-cols-3 gap-x-5 text-sm">
          <dt className="text-muted" />
          <dt className="text-muted">{tr(lang, 'Atoms deposited', 'Átomos depositados')}</dt>
          <dt className="text-muted">{tr(lang, 'Roughness', 'Rugosidad')}</dt>
          <dd>{tr(lang, 'slow', 'lenta')}</dd>
          <dd className="font-mono tabular-nums">{s.slow.deposited}</dd>
          <dd className="font-mono tabular-nums">{s.slow.rough.toFixed(1)}</dd>
          <dd>{tr(lang, 'fast', 'rápida')}</dd>
          <dd className="font-mono tabular-nums">{s.fast.deposited}</dd>
          <dd className="font-mono tabular-nums">{s.fast.rough.toFixed(1)}</dd>
        </dl>
      </div>
      <Caption>
        {tr(
          lang,
          'Small dots are lithium ions moving toward the electrode at the bottom; squares are deposited lithium. On the left, ions arrive slowly and each new atom has time to settle into a low spot. On the right, ions arrive faster than they can spread: the first bump catches the next ions, and branches grow. Roughness is the spread of the deposit height, in cells.',
          'Los puntos pequeños son iones de litio que van hacia el electrodo de abajo; los cuadros son litio depositado. A la izquierda los iones llegan despacio y cada átomo nuevo tiene tiempo de acomodarse en un hueco. A la derecha llegan más rápido de lo que pueden repartirse: el primer bulto atrapa a los siguientes iones y crecen ramas. La rugosidad es la dispersión de la altura del depósito, en celdas.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: concentration next to the electrode under constant current, and Sand's time.
// ---------------------------------------------------------------------------

const FARADAY = 96485.33212;

/** Complementary error function (Abramowitz and Stegun 7.1.26, |error| < 1.5e-7). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const value = poly * Math.exp(-z * z);
  return x >= 0 ? value : 2 - value;
}

/** Sand's time in seconds: pi D (c0 F)^2 / (4 (J t_a)^2), SI units. */
export const sandsTime = (D: number, c0: number, J: number, ta: number) => (Math.PI * D * (c0 * FARADAY) ** 2) / (4 * (J * ta) ** 2);

/** Concentration at distance x (m) and time t (s) for semi-infinite diffusion with a constant consuming flux. */
export function concentration(x: number, t: number, D: number, c0: number, J: number, ta: number): number {
  if (t <= 0) return c0;
  const g = (J * ta) / FARADAY;
  const s = Math.sqrt(D * t);
  return c0 - (2 * g / D) * ((s / Math.sqrt(Math.PI)) * Math.exp(-(x * x) / (4 * D * t)) - (x / 2) * erfc(x / (2 * s)));
}

const formatDuration = (seconds: number, lang: FigureProps['lang']) =>
  seconds < 120
    ? `${seconds.toFixed(0)} s`
    : seconds < 7200
      ? `${(seconds / 60).toFixed(1)} min`
      : `${(seconds / 3600).toFixed(1)} ${tr(lang, 'h', 'h')}`;

function DepositionLab({ lang }: { lang: FigureProps['lang'] }) {
  const [current, setCurrent] = useState(5); // mA/cm2
  const [c0, setC0] = useState(1); // mol/L
  const [diffusivity, setDiffusivity] = useState(3); // 1e-10 m2/s
  const [ta, setTa] = useState(0.6);
  const [fraction, setFraction] = useState(0.5);

  const J = current * 10;
  const D = diffusivity * 1e-10;
  const c = c0 * 1000;
  const ts = sandsTime(D, c, J, ta);
  const depth = Math.sqrt(D * ts);

  const series = useMemo(() => {
    const xs = Array.from({ length: 101 }, (_, i) => (i / 100) * Math.max(4 * depth, 1e-6));
    return [
      {
        name: tr(lang, `t = ${(fraction * 100).toFixed(0)} % of Sand's time`, `t = ${(fraction * 100).toFixed(0)} % del tiempo de Sand`),
        points: xs.map((x) => [x * 1e6, Math.max(0, concentration(x, fraction * ts, D, c, J, ta)) / c] as [number, number]),
      },
      {
        name: tr(lang, "at Sand's time", 'en el tiempo de Sand'),
        color: 2 as const,
        dashed: true,
        points: xs.map((x) => [x * 1e6, Math.max(0, concentration(x, ts, D, c, J, ta)) / c] as [number, number]),
      },
    ];
  }, [fraction, ts, D, c, J, ta, depth, lang]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Current density J', 'Densidad de corriente J')} value={current} min={0.5} max={20} step={0.5} onChange={setCurrent} format={(v) => `${v.toFixed(1)} mA/cm²`} />
        <Slider label={tr(lang, 'Salt concentration c₀', 'Concentración de sal c₀')} value={c0} min={0.25} max={3} step={0.05} onChange={setC0} format={(v) => `${v.toFixed(2)} M`} />
        <Slider label={tr(lang, 'Diffusion coefficient D', 'Coeficiente de difusión D')} value={diffusivity} min={0.5} max={6} step={0.1} onChange={setDiffusivity} format={(v) => `${v.toFixed(1)}×10⁻¹⁰ m²/s`} />
        <Slider label={tr(lang, 'Anion transference number tₐ = 1 − t₊', 'Número de transferencia del anión tₐ = 1 − t₊')} value={ta} min={0.2} max={0.9} step={0.05} onChange={setTa} format={(v) => v.toFixed(2)} />
        <Slider label={tr(lang, 'Time shown', 'Tiempo mostrado')} value={fraction} min={0.05} max={1} step={0.05} onChange={setFraction} format={(v) => `${(v * 100).toFixed(0)} %`} />
      </div>
      <LinePlot
        series={series}
        yDomain={[0, 1.05]}
        xLabel={tr(lang, 'distance from the electrode (µm)', 'distancia al electrodo (µm)')}
        yLabel="c / c₀"
        label={tr(lang, 'Salt concentration against distance from the electrode.', 'Concentración de sal frente a la distancia al electrodo.')}
      />
      <Caption>
        {tr(
          lang,
          `Sand's time: ${formatDuration(ts, lang)}. By then the depleted layer is about √(D·t) = ${(depth * 1e6).toFixed(0)} µm thick; if the separator is thinner, the semi-infinite picture no longer holds. Doubling the current divides Sand's time by four.`,
          `Tiempo de Sand: ${formatDuration(ts, lang)}. Para entonces la capa empobrecida mide unos √(D·t) = ${(depth * 1e6).toFixed(0)} µm; si el separador es más delgado, la imagen semiinfinita ya no vale. Duplicar la corriente divide el tiempo de Sand entre cuatro.`,
        )}
      </Caption>
    </div>
  );
}
