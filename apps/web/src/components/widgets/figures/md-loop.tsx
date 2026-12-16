'use client';

import { useMemo, useRef, useState } from 'react';
import {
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

export function MdLoopFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <TimestepLab lang={lang} /> : <MdLoopConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: Lennard-Jones discs in a periodic box, integrated with velocity
// Verlet. Each step: forces from positions, then velocities, then positions.
// ---------------------------------------------------------------------------

const N = 14;
const BOX = 6; // in units of sigma
const SCALE = 50; // px per sigma
const STAGES = ['positions', 'forces', 'velocities', 'move'] as const;

interface Particles {
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  fx: Float64Array;
  fy: Float64Array;
}

function minimumImage(d: number) {
  return d - BOX * Math.round(d / BOX);
}

/** Lennard-Jones forces and potential energy (epsilon = sigma = 1), cut at 2.5 sigma. */
function computeForces(p: Particles): number {
  p.fx.fill(0);
  p.fy.fill(0);
  let energy = 0;
  for (let i = 0; i < N; i += 1) {
    for (let j = i + 1; j < N; j += 1) {
      const dx = minimumImage(p.x[i]! - p.x[j]!);
      const dy = minimumImage(p.y[i]! - p.y[j]!);
      const r2 = Math.max(0.5, dx * dx + dy * dy);
      if (r2 > 6.25) continue;
      const inv6 = 1 / (r2 * r2 * r2);
      energy += 4 * (inv6 * inv6 - inv6);
      const f = (24 * (2 * inv6 * inv6 - inv6)) / r2;
      p.fx[i]! += f * dx;
      p.fy[i]! += f * dy;
      p.fx[j]! -= f * dx;
      p.fy[j]! -= f * dy;
    }
  }
  return energy;
}

function createWorld() {
  const rand = seeded(3);
  const p: Particles = {
    x: new Float64Array(N),
    y: new Float64Array(N),
    vx: new Float64Array(N),
    vy: new Float64Array(N),
    fx: new Float64Array(N),
    fy: new Float64Array(N),
  };
  for (let i = 0; i < N; i += 1) {
    p.x[i] = 0.75 + (i % 4) * 1.5 + (Math.floor(i / 4) % 2) * 0.4;
    p.y[i] = 0.75 + Math.floor(i / 4) * 1.5;
    p.vx[i] = (rand() - 0.5) * 2;
    p.vy[i] = (rand() - 0.5) * 2;
  }
  const potential = computeForces(p);
  return { p, potential, steps: 0, energies: [] as number[], stage: 0, stageTime: 0, exploded: false, cost: 0 };
}
type World = ReturnType<typeof createWorld>;

function kinetic(p: Particles) {
  let k = 0;
  for (let i = 0; i < N; i += 1) k += 0.5 * (p.vx[i]! ** 2 + p.vy[i]! ** 2);
  return k;
}

/** One velocity Verlet step. */
function verlet(w: World, dt: number) {
  const p = w.p;
  for (let i = 0; i < N; i += 1) {
    p.vx[i]! += 0.5 * dt * p.fx[i]!;
    p.vy[i]! += 0.5 * dt * p.fy[i]!;
    p.x[i] = (((p.x[i]! + dt * p.vx[i]!) % BOX) + BOX) % BOX;
    p.y[i] = (((p.y[i]! + dt * p.vy[i]!) % BOX) + BOX) % BOX;
  }
  w.potential = computeForces(p);
  for (let i = 0; i < N; i += 1) {
    p.vx[i]! += 0.5 * dt * p.fx[i]!;
    p.vy[i]! += 0.5 * dt * p.fy[i]!;
  }
  w.steps += 1;
  const total = (kinetic(p) + w.potential) / N;
  if (!Number.isFinite(total) || Math.abs(total) > 50) w.exploded = true;
  w.energies.push(total);
  if (w.energies.length > 400) w.energies.shift();
}

const snapshot = (w: World) => ({
  x: Array.from(w.p.x),
  y: Array.from(w.p.y),
  fx: Array.from(w.p.fx),
  fy: Array.from(w.p.fy),
  steps: w.steps,
  energies: w.energies.slice(),
  stage: w.stage,
  exploded: w.exploded,
  cost: w.cost,
});

function MdLoopConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [dt, setDt] = useState(0.005);
  const [source, setSource] = useState<'ff' | 'dft'>('ff');
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);

  useAnimationClock(
    playing,
    (frame) => {
      const w = sim.get();
      if (w.exploded) return;
      // With forces from electronic structure each step is far more expensive,
      // so far fewer steps fit into the same wall-clock time.
      const stepsPerSecond = source === 'ff' ? 400 : 8;
      w.stageTime += frame * stepsPerSecond;
      const steps = Math.floor(w.stageTime);
      w.stageTime -= steps;
      for (let s = 0; s < steps && !w.exploded; s += 1) {
        verlet(w, dt);
        w.cost += source === 'ff' ? 1 : 1000;
      }
      w.stage = source === 'ff' ? (w.stage + 1) % 4 : Math.min(3, Math.floor((w.stageTime % 1) * 4));
      sim.publish();
    },
    sceneRef,
  );

  const s = sim.state;
  const plotPoints = (() => {
    if (s.energies.length < 2) return '';
    const min = Math.min(...s.energies);
    const max = Math.max(...s.energies);
    const span = Math.max(0.05, max - min);
    return s.energies.map((e, i) => `${330 + (i / 400) * 290},${150 - ((e - min) / span) * 100}`).join(' ');
  })();
  const stageNames: Record<(typeof STAGES)[number], string> = {
    positions: tr(lang, '1. Positions of the atoms', '1. Posiciones de los átomos'),
    forces:
      source === 'ff'
        ? tr(lang, '2. Forces from a force field', '2. Fuerzas de un campo de fuerza')
        : tr(lang, '2. Forces from the electrons (DFT)', '2. Fuerzas de los electrones (DFT)'),
    velocities: tr(lang, '3. Update velocities: F = m a', '3. Actualizar velocidades: F = m a'),
    move: tr(lang, `4. Move atoms by Δt, repeat`, '4. Mover los átomos Δt y repetir'),
  };

  return (
    <div>
      <div className="mb-3">
        <Choice
          label={tr(lang, 'Where forces come from', 'De dónde salen las fuerzas')}
          value={source}
          onChange={setSource}
          options={[
            { value: 'ff', label: tr(lang, 'Force field (classical MD)', 'Campo de fuerza (MD clásica)') },
            { value: 'dft', label: tr(lang, 'Electrons (AIMD)', 'Electrones (AIMD)') },
          ]}
        />
      </div>
      <Scene
        width={640}
        height={320}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Molecular dynamics of ${N} atoms. Step ${s.steps}. ${s.exploded ? 'The simulation blew up: the time step is too large.' : ''}`,
          `Dinámica molecular de ${N} átomos. Paso ${s.steps}. ${s.exploded ? 'La simulación explotó: el paso de tiempo es demasiado grande.' : ''}`,
        )}
      >
        <rect x="10" y="10" width={BOX * SCALE} height={BOX * SCALE} fill="var(--surface)" stroke="var(--line-strong)" />
        {s.x.map((x, i) => {
          const cx = 10 + x * SCALE;
          const cy = 10 + s.y[i]! * SCALE;
          const fx = Math.max(-40, Math.min(40, s.fx[i]! * 2));
          const fy = Math.max(-40, Math.min(40, s.fy[i]! * 2));
          return (
            <g key={i}>
              {source === 'dft' ? <circle cx={cx} cy={cy} r="26" fill="var(--series-1)" opacity="0.13" /> : null}
              <circle cx={cx} cy={cy} r="16" fill="var(--accent)" opacity="0.8" stroke="var(--surface)" strokeWidth="1.5" />
              {s.stage === 1 || s.stage === 2 ? (
                <line x1={cx} y1={cy} x2={cx + fx} y2={cy + fy} stroke="var(--series-2)" strokeWidth="2.5" markerEnd="url(#md-arrow)" />
              ) : null}
            </g>
          );
        })}
        <defs>
          <marker id="md-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill="var(--series-2)" />
          </marker>
        </defs>
        {/* The loop */}
        {STAGES.map((stage, index) => (
          <g key={stage} transform={`translate(330 ${180 + index * 32})`}>
            <rect width="290" height="26" rx="6" fill={s.stage === index ? 'var(--accent-soft)' : 'var(--surface)'} stroke={s.stage === index ? 'var(--accent)' : 'var(--line)'} />
            <text x="10" y="17" fontSize="12" fontWeight={s.stage === index ? 600 : 400} fill="var(--ink)">
              {stageNames[stage]}
            </text>
          </g>
        ))}
        <text x="330" y="40" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'total energy per atom (should stay flat)', 'energía total por átomo (debería quedar plana)')}
        </text>
        <rect x="330" y="46" width="290" height="110" fill="var(--surface)" stroke="var(--line)" />
        <polyline points={plotPoints} fill="none" stroke="var(--series-1)" strokeWidth="2" />
        {s.exploded ? (
          <text x="475" y="105" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--danger)">
            {tr(lang, 'Blew up: Δt too large', 'Explotó: Δt demasiado grande')}
          </text>
        ) : null}
      </Scene>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <PlayControls
          lang={lang}
          playing={playing}
          onToggle={() => setPlaying(!playing)}
          onRestart={sim.reset}
          onStep={() => {
            const w = sim.get();
            if (!w.exploded) verlet(w, dt);
            w.stage = (w.stage + 1) % 4;
            sim.publish();
          }}
        />
        <Slider
          label={tr(lang, 'Time step Δt', 'Paso de tiempo Δt')}
          value={dt}
          min={0.001}
          max={0.03}
          step={0.001}
          onChange={(value) => {
            setDt(value);
            sim.reset();
          }}
          format={(v) => `${v.toFixed(3)} τ`}
          hint={tr(lang, 'In reduced units; try 0.02 and above.', 'En unidades reducidas; prueba 0.02 o más.')}
        />
        <p className="text-sm">
          {tr(lang, 'Steps', 'Pasos')}: <span className="font-mono">{s.steps}</span> · {tr(lang, 'Cost', 'Costo')}:{' '}
          <span className="font-mono">{s.cost.toLocaleString(lang)}</span>
        </p>
      </div>
      <Caption>
        {tr(
          lang,
          'Orange arrows are the forces. Classical MD gets them from a fitted formula; AIMD solves for the electrons (blue halos) at every step, which costs roughly a thousand times more here, so the same wall-clock time buys far fewer steps. With a small time step the total energy stays flat; with a large one it drifts and the run blows up.',
          'Las flechas naranjas son las fuerzas. La MD clásica las obtiene de una fórmula ajustada; la AIMD resuelve los electrones (halos azules) en cada paso, lo que aquí cuesta unas mil veces más, así que en el mismo tiempo real caben muchos menos pasos. Con un paso de tiempo pequeño la energía total queda plana; con uno grande se desvía y la corrida explota.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: velocity Verlet on one bond vibration. How many steps per period keep
// the energy constant?
// ---------------------------------------------------------------------------

const C_CM_PER_FS = 2.99792458e-5; // speed of light in cm/fs

/** Relative energy error of velocity Verlet on a harmonic oscillator after each step. */
export function harmonicEnergyTrace(wavenumber: number, dtFs: number, totalFs: number): [number, number][] {
  const omega = 2 * Math.PI * C_CM_PER_FS * wavenumber; // rad/fs
  let x = 1;
  let v = 0;
  const e0 = 0.5 * omega * omega;
  const out: [number, number][] = [[0, 0]];
  const steps = Math.min(4000, Math.ceil(totalFs / dtFs));
  for (let n = 1; n <= steps; n += 1) {
    v += -0.5 * dtFs * omega * omega * x;
    x += dtFs * v;
    v += -0.5 * dtFs * omega * omega * x;
    const e = 0.5 * v * v + 0.5 * omega * omega * x * x;
    out.push([n * dtFs, (e - e0) / e0]);
    if (!Number.isFinite(e) || Math.abs(e / e0) > 1e6) break;
  }
  return out;
}

function TimestepLab({ lang }: { lang: FigureProps['lang'] }) {
  const [bond, setBond] = useState<'oh' | 'co' | 'lio'>('oh');
  const [dt, setDt] = useState(1);
  const wavenumber = { oh: 3700, co: 1750, lio: 400 }[bond];
  const period = 1 / (C_CM_PER_FS * wavenumber);
  const trace = useMemo(() => harmonicEnergyTrace(wavenumber, dt, 200), [wavenumber, dt]);
  const maxError = Math.max(...trace.map(([, e]) => Math.abs(e)));
  const stable = dt < period / Math.PI;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <Choice
          label={tr(lang, 'Fastest vibration', 'Vibración más rápida')}
          value={bond}
          onChange={setBond}
          options={[
            { value: 'oh', label: 'O–H 3700 cm⁻¹' },
            { value: 'co', label: 'C=O 1750 cm⁻¹' },
            { value: 'lio', label: 'Li–O 400 cm⁻¹' },
          ]}
        />
        <Slider label={tr(lang, 'Time step Δt', 'Paso de tiempo Δt')} value={dt} min={0.1} max={6} step={0.1} onChange={setDt} format={(v) => `${v.toFixed(1)} fs`} />
      </div>
      <LinePlot
        series={[{ name: 'ΔE/E', points: trace }]}
        xDomain={[0, 200]}
        xLabel={tr(lang, 'time (fs)', 'tiempo (fs)')}
        yLabel={tr(lang, 'relative energy error', 'error relativo de energía')}
        label={tr(lang, 'Relative energy error of velocity Verlet against time for one bond vibration.', 'Error relativo de energía de Verlet de velocidades frente al tiempo, para la vibración de un enlace.')}
      />
      <Caption>
        {tr(
          lang,
          `Period of the vibration: ${period.toFixed(1)} fs, so Δt = ${dt.toFixed(1)} fs gives ${(period / dt).toFixed(1)} steps per period. Largest energy error: ${(maxError * 100).toPrecision(2)} %. ${stable ? 'Stable.' : 'Unstable: velocity Verlet diverges once Δt exceeds the period divided by π.'} A common rule is at least 10–20 steps per period of the fastest motion, which is why simulations with hydrogen use 0.5–1 fs.`,
          `Periodo de la vibración: ${period.toFixed(1)} fs, así que Δt = ${dt.toFixed(1)} fs da ${(period / dt).toFixed(1)} pasos por periodo. Error de energía más grande: ${(maxError * 100).toPrecision(2)} %. ${stable ? 'Estable.' : 'Inestable: Verlet de velocidades diverge cuando Δt supera el periodo dividido entre π.'} Una regla común es al menos 10–20 pasos por periodo del movimiento más rápido; por eso las simulaciones con hidrógeno usan 0.5–1 fs.`,
        )}
      </Caption>
    </div>
  );
}
