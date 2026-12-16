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
  seeded,
  tr,
  useAnimationClock,
  usePlaying,
  useSimulation,
  type FigureProps,
} from '../figure-kit';

/** Decay constant of direct tunneling, in 1/nm, for a rectangular barrier of height phi (eV). */
export const tunnelingKappa = (phiEv: number) => 5.123 * Math.sqrt(phiEv);

export function SeiFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <SeiLab lang={lang} /> : <SeiConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: electrons try to cross a growing layer; each one that reaches the
// electrolyte decomposes a molecule and thickens the layer. Lithium ions keep
// crossing. Optional cracking exposes fresh metal.
// ---------------------------------------------------------------------------

const W = 640;
const H = 300;
const METAL = 70;
const LAMBDA = 9; // px: thickness over which crossing becomes e times less likely
const LEAK = 0.012; // defects and other electron paths

interface Molecule {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  flash: number;
}
interface Electron {
  id: number;
  x: number;
  y: number;
  stopAt: number | null;
  life: number;
}
interface Ion {
  id: number;
  x: number;
  y: number;
}
interface Product {
  x: number;
  y: number;
  kind: 'LiF' | 'Li2CO3' | 'organic';
}

/** Keep a drifting particle inside the box (left wall handled by the caller). */
function bounce(m: { x: number; y: number; vx: number; vy: number }, right: number, top: number, bottom: number) {
  if (m.x > right) {
    m.x = right;
    m.vx = -Math.abs(m.vx);
  }
  if (m.y < top) {
    m.y = top;
    m.vy = Math.abs(m.vy);
  }
  if (m.y > bottom) {
    m.y = bottom;
    m.vy = -Math.abs(m.vy);
  }
}

function createWorld(seed: number) {
  const rand = seeded(seed);
  const molecules: Molecule[] = Array.from({ length: 16 }, (_, id) => ({
    id,
    x: METAL + 60 + rand() * (W - METAL - 80),
    y: 20 + rand() * (H - 40),
    vx: (rand() - 0.5) * 30,
    vy: (rand() - 0.5) * 30,
    flash: 0,
  }));
  return {
    rand,
    t: 0,
    thickness: 2,
    molecules,
    electrons: [] as Electron[],
    ions: [] as Ion[],
    products: [] as Product[],
    history: [[0, 2]] as [number, number][],
    nextId: 100,
    spawnE: 0,
    spawnI: 0,
    reductions: 0,
    lastCrack: 0,
  };
}

type World = ReturnType<typeof createWorld>;

/** What the scene draws: copies, so rendering never reads the mutable world. */
const snapshot = (w: World) => ({
  t: w.t,
  thickness: w.thickness,
  reductions: w.reductions,
  molecules: w.molecules.map((m) => ({ ...m })),
  electrons: w.electrons.map((e) => ({ ...e })),
  ions: w.ions.map((ion) => ({ ...ion })),
  products: w.products.slice(),
  history: w.history.slice(),
});

function SeiConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [cracking, setCracking] = useState(false);
  const sim = useSimulation(() => createWorld(7), snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);

  const step = (dt: number) => {
    const w = sim.get();
    w.t += dt;
    const front = METAL + w.thickness;

    // Electrons leave the metal at a steady rate. Each decides at birth whether it gets through.
    w.spawnE += dt * 7;
    while (w.spawnE >= 1) {
      w.spawnE -= 1;
      const p = Math.exp(-w.thickness / LAMBDA) + LEAK;
      const crosses = w.rand() < p;
      w.electrons.push({
        id: w.nextId++,
        x: METAL - 4,
        y: 18 + w.rand() * (H - 36),
        stopAt: crosses ? null : METAL + w.rand() * Math.max(2, w.thickness * 0.9),
        life: 1,
      });
    }
    // Lithium ions arrive from the electrolyte and cross the layer regardless of its thickness.
    w.spawnI += dt * 2.2;
    while (w.spawnI >= 1) {
      w.spawnI -= 1;
      w.ions.push({ id: w.nextId++, x: W - 10, y: 20 + w.rand() * (H - 40) });
    }

    for (const e of w.electrons) {
      if (e.stopAt !== null && e.x >= e.stopAt) {
        e.life -= dt * 2.5;
        continue;
      }
      e.x += 240 * dt;
      if (e.stopAt === null && e.x >= front) {
        // Reaches the electrolyte: reduce the nearest molecule.
        let best: Molecule | null = null;
        let bestD = Infinity;
        for (const m of w.molecules) {
          const d = Math.hypot(m.x - e.x, m.y - e.y);
          if (d < bestD) {
            bestD = d;
            best = m;
          }
        }
        if (best) {
          best.flash = 1;
          w.reductions += 1;
          w.thickness = Math.min(W - METAL - 120, w.thickness + 1.3);
          const kinds: Product['kind'][] = ['LiF', 'Li2CO3', 'organic'];
          for (let i = 0; i < 2; i += 1) {
            w.products.push({ x: METAL + w.rand() * w.thickness, y: 8 + w.rand() * (H - 16), kind: kinds[Math.floor(w.rand() * 3)]! });
          }
          if (w.products.length > 420) w.products.splice(0, w.products.length - 420);
          // The molecule is consumed; a fresh one arrives from the bulk.
          best.x = METAL + w.thickness + 60 + w.rand() * (W - METAL - w.thickness - 90);
          best.y = 20 + w.rand() * (H - 40);
        }
        e.life = 0;
      }
    }
    w.electrons = w.electrons.filter((e) => e.life > 0 && e.x < W);

    for (const ion of w.ions) ion.x -= 110 * dt;
    w.ions = w.ions.filter((ion) => ion.x > METAL - 6);

    for (const m of w.molecules) {
      m.vx += (w.rand() - 0.5) * 80 * dt;
      m.vy += (w.rand() - 0.5) * 80 * dt;
      m.vx *= 0.98;
      m.vy *= 0.98;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const left = METAL + w.thickness + 14;
      if (m.x < left) {
        m.x = left;
        m.vx = Math.abs(m.vx) + 8;
      }
      bounce(m, W - 12, 14, H - 14);
      m.flash = Math.max(0, m.flash - dt * 2);
    }

    // A cracking electrode (silicon, lithium metal) breaks the layer now and then.
    if (cracking && w.t - w.lastCrack > 6 && w.thickness > 30) {
      w.lastCrack = w.t;
      w.thickness *= 0.35;
      w.products = w.products.filter((p) => p.x < METAL + w.thickness);
    }

    if (w.t - w.history.at(-1)![0] > 0.25) w.history.push([w.t, w.thickness]);
    if (w.t > 90) Object.assign(w, createWorld(7));
    sim.publish();
  };

  useAnimationClock(playing, step, sceneRef);
  const w = sim.state;
  const p = Math.exp(-w.thickness / LAMBDA) + LEAK;
  const nm = (w.thickness / 10).toFixed(1);

  const label = tr(
    lang,
    `Animation: a lithium metal electrode on the left, an electrolyte on the right. The interphase between them is ${nm} units thick. Electrons that cross it decompose electrolyte molecules, whose products thicken the layer; lithium ions keep crossing.`,
    `Animación: un electrodo de litio metálico a la izquierda y un electrolito a la derecha. La interfase entre ellos mide ${nm} unidades. Los electrones que la cruzan descomponen moléculas del electrolito y sus productos engrosan la capa; los iones de litio siguen pasando.`,
  );

  const maxT = Math.max(20, w.t);
  const maxL = Math.max(40, ...w.history.map(([, l]) => l));
  const inset = w.history.map(([t, l]) => `${(W - 196 + (t / maxT) * 180).toFixed(1)},${(98 - (l / maxL) * 74).toFixed(1)}`).join(' ');

  return (
    <div>
      <Scene width={W} height={H} label={label} sceneRef={sceneRef}>
        <defs>
          <linearGradient id="sei-metal" x1="0" x2="1">
            <stop offset="0" stopColor={ATOM.Li} stopOpacity="0.85" />
            <stop offset="1" stopColor={ATOM.Li} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width={METAL} height={H} fill="url(#sei-metal)" />
        <text x={METAL / 2} y={H - 10} textAnchor="middle" fontSize="12" fill="#fff" fontWeight="600">
          Li
        </text>
        <rect x={METAL} y="0" width={w.thickness} height={H} fill="var(--line-strong)" opacity="0.45" />
        {w.products.map((prod, index) => (
          <rect
            key={index}
            x={prod.x - 2.5}
            y={prod.y - 2.5}
            width="5"
            height="5"
            rx={prod.kind === 'organic' ? 2.5 : 0.5}
            fill={prod.kind === 'LiF' ? ATOM.F : prod.kind === 'Li2CO3' ? ATOM.C : '#b08968'}
            opacity="0.9"
          />
        ))}
        <line x1={METAL + w.thickness} x2={METAL + w.thickness} y1="0" y2={H} stroke="var(--ink-muted)" strokeDasharray="3 3" />
        {w.molecules.map((m) => (
          <g key={m.id} transform={`translate(${m.x} ${m.y})`}>
            {m.flash > 0 ? <circle r={14 * m.flash + 6} fill="var(--series-2)" opacity={m.flash * 0.5} /> : null}
            <circle r="6" fill={ATOM.C} stroke="var(--surface)" strokeWidth="1" />
            <circle cx="-7" cy="4" r="4" fill={ATOM.O} />
            <circle cx="7" cy="4" r="4" fill={ATOM.O} />
            <circle cx="0" cy="-8" r="4" fill={ATOM.O} />
          </g>
        ))}
        {w.ions.map((ion) => (
          <g key={ion.id} transform={`translate(${ion.x} ${ion.y})`}>
            <circle r="5" fill={ATOM.Li} stroke="var(--surface)" strokeWidth="1" />
            <text y="-7" textAnchor="middle" fontSize="8" fill="var(--ink)">
              Li⁺
            </text>
          </g>
        ))}
        {w.electrons.map((e) => (
          <circle key={e.id} cx={e.x} cy={e.y} r="3" fill={ATOM.e} opacity={Math.max(0, e.life)} />
        ))}
        <g>
          <rect x={W - 206} y="10" width="198" height="104" rx="6" fill="var(--surface)" stroke="var(--line)" />
          <text x={W - 198} y="24" fontSize="10" fill="var(--ink-muted)">
            {tr(lang, 'thickness over time', 'grosor en el tiempo')}
          </text>
          <polyline points={inset} fill="none" stroke="var(--series-1)" strokeWidth="2" />
        </g>
      </Scene>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <PlayControls
          lang={lang}
          playing={playing}
          onToggle={() => setPlaying(!playing)}
          onRestart={sim.reset}
          onStep={() => step(0.05)}
        >
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cracking} onChange={(event) => setCracking(event.target.checked)} />
            {tr(lang, 'Electrode cracks the layer', 'El electrodo agrieta la capa')}
          </label>
        </PlayControls>
        <dl className="grid grid-cols-3 gap-x-5 text-sm">
          <dt className="text-muted">{tr(lang, 'Thickness', 'Grosor')}</dt>
          <dt className="text-muted">{tr(lang, 'Electron gets through', 'El electrón pasa')}</dt>
          <dt className="text-muted">{tr(lang, 'Molecules reduced', 'Moléculas reducidas')}</dt>
          <dd className="font-mono tabular-nums">{nm} nm*</dd>
          <dd className="font-mono tabular-nums">{(p * 100).toFixed(p < 0.1 ? 1 : 0)} %</dd>
          <dd className="font-mono tabular-nums">{w.reductions}</dd>
        </dl>
      </div>
      <Caption>
        {tr(
          lang,
          'Blue dots are electrons leaving the metal; purple dots are lithium ions. Green and gray squares are inorganic products (LiF, Li₂CO₃), brown ones organic products. *Thickness in illustration units: the animation shows the idea, not real rates.',
          'Los puntos azules son electrones que salen del metal; los morados, iones de litio. Los cuadros verdes y grises son productos inorgánicos (LiF, Li₂CO₃) y los cafés, productos orgánicos. *Grosor en unidades de ilustración: la animación muestra la idea, no velocidades reales.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: tunneling factor against thickness, and the two growth laws.
// ---------------------------------------------------------------------------

function SeiLab({ lang }: { lang: FigureProps['lang'] }) {
  const [phi, setPhi] = useState(2);
  const [kDiff, setKDiff] = useState(1.6);
  const [kRate, setKRate] = useState(0.3);
  const [axis, setAxis] = useState<'t' | 'sqrt'>('t');
  const kappa = tunnelingKappa(phi);

  const tunneling = useMemo(
    () => Array.from({ length: 61 }, (_, i) => [i * 0.05, Math.exp(-2 * kappa * i * 0.05)] as [number, number]),
    [kappa],
  );
  const growth = useMemo(() => {
    const times = Array.from({ length: 81 }, (_, i) => (i / 80) * 100);
    const x = (t: number) => (axis === 't' ? t : Math.sqrt(t));
    return [
      { name: tr(lang, 'transport-limited: L = √(2kt)', 'limitado por transporte: L = √(2kt)'), color: 1 as const, points: times.map((t) => [x(t), Math.sqrt(2 * kDiff * t)] as [number, number]) },
      { name: tr(lang, 'reaction-limited: L = k′t', 'limitado por reacción: L = k′t'), color: 2 as const, dashed: true, points: times.map((t) => [x(t), kRate * t] as [number, number]) },
    ];
  }, [kDiff, kRate, axis, lang]);

  return (
    <div className="space-y-6">
      <div>
        <Slider
          label={tr(lang, 'Barrier height φ', 'Altura de la barrera φ')}
          value={phi}
          min={0.5}
          max={4}
          step={0.1}
          onChange={setPhi}
          format={(v) => `${v.toFixed(1)} eV  (κ = ${tunnelingKappa(v).toFixed(2)} nm⁻¹)`}
        />
        <LinePlot
          series={[{ name: 'exp(−2κd)', points: tunneling }]}
          xLabel={tr(lang, 'film thickness d (nm)', 'grosor de la película d (nm)')}
          yLabel={tr(lang, 'tunneling factor', 'factor de túnel')}
          yDomain={[1e-24, 1]}
          logY
          label={tr(
            lang,
            `Tunneling factor exp(−2κd) against thickness on a logarithmic axis, for φ = ${phi.toFixed(1)} eV. It falls by ${(2 * kappa * 0.4343).toFixed(1)} orders of magnitude per nanometer.`,
            `Factor de túnel exp(−2κd) frente al grosor, en eje logarítmico, para φ = ${phi.toFixed(1)} eV. Cae ${(2 * kappa * 0.4343).toFixed(1)} órdenes de magnitud por nanómetro.`,
          )}
        />
        <Caption>
          {tr(
            lang,
            `Each extra nanometer divides the chance of direct tunneling by about 10^${(2 * kappa * 0.4343).toFixed(1)}. Direct tunneling alone would stop growth within a few nanometers.`,
            `Cada nanómetro adicional divide la probabilidad de túnel directo entre unos 10^${(2 * kappa * 0.4343).toFixed(1)}. El túnel directo por sí solo detendría el crecimiento en pocos nanómetros.`,
          )}
        </Caption>
      </div>
      <div>
        <div className="flex flex-wrap items-end gap-4">
          <Slider label="k" value={kDiff} min={0.2} max={5} step={0.1} onChange={setKDiff} format={(v) => `${v.toFixed(1)} nm²/h`} />
          <Slider label="k′" value={kRate} min={0.05} max={1} step={0.05} onChange={setKRate} format={(v) => `${v.toFixed(2)} nm/h`} />
          <Choice
            label={tr(lang, 'Horizontal axis', 'Eje horizontal')}
            value={axis}
            onChange={setAxis}
            options={[
              { value: 't', label: 't' },
              { value: 'sqrt', label: '√t' },
            ]}
          />
        </div>
        <LinePlot
          series={growth}
          xLabel={axis === 't' ? tr(lang, 'time t (h)', 'tiempo t (h)') : tr(lang, '√t (h^½)', '√t (h^½)')}
          yLabel={tr(lang, 'thickness L (nm)', 'grosor L (nm)')}
          label={tr(
            lang,
            'Thickness against time for transport-limited and reaction-limited growth. Against the square root of time, transport-limited growth is a straight line.',
            'Grosor frente al tiempo para crecimiento limitado por transporte y por reacción. Frente a la raíz del tiempo, el crecimiento limitado por transporte es una recta.',
          )}
        />
        <Caption>
          {tr(
            lang,
            'Switch the axis to √t: the transport-limited curve becomes a straight line. That is the quick test for real thickness or capacity-loss data.',
            'Cambia el eje a √t: la curva limitada por transporte se vuelve una recta. Esa es la prueba rápida para datos reales de grosor o de pérdida de capacidad.',
          )}
        </Caption>
      </div>
    </div>
  );
}
