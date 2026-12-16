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

/**
 * A model free-energy profile along a reaction coordinate xi (in units of kT):
 * a double well whose barrier, measured from the reactant well at xi = -1, is
 * `barrier` (to within a few percent), tilted so that the product well at
 * xi = +1 is `drop` lower than the reactant.
 */
export const profile = (xi: number, barrier: number, drop: number) => (barrier + drop / 2) * (xi * xi - 1) ** 2 - (drop / 2) * xi;
export const meanForce = (xi: number, barrier: number, drop: number) => -((barrier + drop / 2) * 4 * xi * (xi * xi - 1) - drop / 2);

/** Gaussian random numbers from a uniform generator (Box–Muller). */
function gaussian(rand: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(1e-12, rand()))) * Math.cos(2 * Math.PI * rand());
}

/** Thermodynamic integration: integrate noisy mean forces measured at evenly spaced windows (trapezoid rule). */
export function integrateMeanForce(xs: number[], forces: number[]): number[] {
  const out = [0];
  for (let i = 1; i < xs.length; i += 1) out.push(out[i - 1]! - ((forces[i]! + forces[i - 1]!) / 2) * (xs[i]! - xs[i - 1]!));
  return out;
}

export function FreeEnergyFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <FreeEnergyLab lang={lang} /> : <FreeEnergyConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: waiting for a rare crossing, versus pulling the system along the
// path window by window and adding up the force it pushes back with.
// ---------------------------------------------------------------------------

const W = 640;
const H = 300;
const XI_MIN = -1.6;
const XI_MAX = 1.6;
const DROP = 2;
const WINDOWS = Array.from({ length: 17 }, (_, i) => -1.2 + i * 0.15);

function createWorld() {
  return {
    rand: seeded(9),
    xi: -1,
    time: 0,
    crossings: 0,
    side: -1,
    window: 0,
    windowTime: 0,
    forceSum: 0,
    forceCount: 0,
    measured: [] as { xi: number; force: number }[],
  };
}
type World = ReturnType<typeof createWorld>;
const snapshot = (w: World) => ({
  xi: w.xi,
  time: w.time,
  crossings: w.crossings,
  window: w.window,
  measured: w.measured.map((m) => ({ ...m })),
  current: w.forceCount ? w.forceSum / w.forceCount : 0,
});

function FreeEnergyConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [mode, setMode] = useState<'wait' | 'pull'>('wait');
  const [barrier, setBarrier] = useState(8);
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);

  useAnimationClock(
    playing,
    (dt) => {
      const w = sim.get();
      const substeps = 20;
      const h = (dt * 2) / substeps;
      for (let k = 0; k < substeps; k += 1) {
        w.time += h;
        if (mode === 'wait') {
          // Overdamped Langevin dynamics at kT = 1.
          w.xi += meanForce(w.xi, barrier, DROP) * h + Math.sqrt(2 * h) * gaussian(w.rand);
          w.xi = Math.max(XI_MIN, Math.min(XI_MAX, w.xi));
          const side = w.xi > 0.6 ? 1 : w.xi < -0.6 ? -1 : 0;
          if (side !== 0 && side !== w.side) {
            if (w.side !== 0) w.crossings += 1;
            w.side = side;
          }
        } else if (w.window < WINDOWS.length) {
          // The coordinate is held at the window; the system jiggles and pushes back.
          const target = WINDOWS[w.window]!;
          w.xi = target + 0.02 * gaussian(w.rand);
          w.forceSum += meanForce(target, barrier, DROP) + 3 * gaussian(w.rand);
          w.forceCount += 1;
          w.windowTime += h;
          if (w.windowTime > 0.9) {
            w.measured.push({ xi: target, force: w.forceSum / w.forceCount });
            w.window += 1;
            w.windowTime = 0;
            w.forceSum = 0;
            w.forceCount = 0;
          }
        }
      }
      sim.publish();
    },
    sceneRef,
  );

  const s = sim.state;
  const sx = (xi: number) => 50 + ((xi - XI_MIN) / (XI_MAX - XI_MIN)) * (W - 100);
  const fMax = profile(0, barrier, DROP) + 2;
  const fMin = profile(1, barrier, DROP) - 1;
  const sy = (f: number) => 250 - ((f - fMin) / (fMax - fMin)) * 200;
  const curve = Array.from({ length: 161 }, (_, i) => XI_MIN + (i / 160) * (XI_MAX - XI_MIN))
    .map((xi) => `${sx(xi)},${sy(profile(xi, barrier, DROP))}`)
    .join(' ');
  const integrated = integrateMeanForce(
    s.measured.map((m) => m.xi),
    s.measured.map((m) => m.force),
  );
  const offset = s.measured.length ? profile(s.measured[0]!.xi, barrier, DROP) : 0;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-4">
        <Choice
          label={tr(lang, 'Strategy', 'Estrategia')}
          value={mode}
          onChange={(value) => {
            setMode(value);
            sim.reset();
          }}
          options={[
            { value: 'wait', label: tr(lang, 'Wait for a crossing', 'Esperar a que cruce') },
            { value: 'pull', label: tr(lang, 'Pull window by window', 'Jalar ventana por ventana') },
          ]}
        />
        <Slider
          label={tr(lang, 'Barrier height', 'Altura de la barrera')}
          value={barrier}
          min={2}
          max={14}
          step={1}
          onChange={(value) => {
            setBarrier(value);
            sim.reset();
          }}
          format={(v) => `${v} kT`}
        />
      </div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          mode === 'wait'
            ? `A particle on a free-energy profile with a ${barrier} kT barrier. Crossings so far: ${s.crossings}.`
            : `The coordinate is held at window ${Math.min(s.window + 1, WINDOWS.length)} of ${WINDOWS.length}; the integrated mean force rebuilds the profile.`,
          mode === 'wait'
            ? `Una partícula sobre un perfil de energía libre con una barrera de ${barrier} kT. Cruces hasta ahora: ${s.crossings}.`
            : `La coordenada se mantiene en la ventana ${Math.min(s.window + 1, WINDOWS.length)} de ${WINDOWS.length}; la fuerza media integrada reconstruye el perfil.`,
        )}
      >
        <defs>
          <clipPath id="free-energy-plot">
            <rect x="0" y="20" width={W} height="250" />
          </clipPath>
        </defs>
        <polyline points={curve} fill="none" stroke="var(--ink-muted)" strokeWidth="2" clipPath="url(#free-energy-plot)" />
        <text x={sx(-1)} y="282" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'reactant', 'reactivo')}
        </text>
        <text x={sx(1)} y="282" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'product', 'producto')}
        </text>
        <text x={sx(0)} y={sy(profile(0, barrier, DROP)) - 10} textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'barrier', 'barrera')}
        </text>
        {mode === 'pull'
          ? WINDOWS.map((xi, i) => (
              <line key={xi} x1={sx(xi)} x2={sx(xi)} y1="30" y2="262" stroke={i === s.window ? 'var(--accent)' : 'var(--line)'} strokeDasharray="3 4" />
            ))
          : null}
        {mode === 'pull'
          ? s.measured.map((m, i) => <circle key={m.xi} cx={sx(m.xi)} cy={sy(offset + integrated[i]!)} r="5" fill="var(--series-2)" stroke="var(--surface)" />)
          : null}
        <circle cx={sx(s.xi)} cy={sy(profile(s.xi, barrier, DROP)) - 10} r="10" fill="var(--series-1)" stroke="var(--surface)" strokeWidth="2" />
        {mode === 'pull' && s.window < WINDOWS.length ? (
          <line
            x1={sx(s.xi)}
            y1={sy(profile(s.xi, barrier, DROP)) - 10}
            x2={sx(s.xi) + Math.max(-60, Math.min(60, s.current * 4))}
            y2={sy(profile(s.xi, barrier, DROP)) - 10}
            stroke="var(--series-2)"
            strokeWidth="3"
          />
        ) : null}
      </Scene>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset} />
        {mode === 'wait' ? (
          <p className="text-sm">
            {tr(lang, 'Simulated time', 'Tiempo simulado')}: <span className="font-mono">{s.time.toFixed(0)}</span> ·{' '}
            {tr(lang, 'crossings', 'cruces')}: <span className="font-mono">{s.crossings}</span>
          </p>
        ) : (
          <p className="text-sm">
            {tr(lang, 'Windows done', 'Ventanas listas')}: <span className="font-mono">{s.measured.length} / {WINDOWS.length}</span>
          </p>
        )}
      </div>
      <Caption>
        {mode === 'wait'
          ? tr(
              lang,
              'The blue ball is the system. At 2–4 kT it hops back and forth; at 8 kT and above it almost never crosses, because the chance falls as e^(−barrier/kT). A plain simulation of a few picoseconds would see no reaction at all.',
              'La bola azul es el sistema. Con 2–4 kT salta de un lado a otro; con 8 kT o más casi nunca cruza, porque la probabilidad cae como e^(−barrera/kT). Una simulación simple de unos picosegundos no vería ninguna reacción.',
            )
          : tr(
              lang,
              'Now the reaction coordinate is fixed at a series of windows. In each one the simulation measures the average force that pushes the system back (orange arrow). Adding up force × distance window by window rebuilds the whole profile (orange dots), barrier included, without waiting for a crossing.',
              'Ahora la coordenada de reacción se fija en una serie de ventanas. En cada una la simulación mide la fuerza promedio con que el sistema empuja de regreso (flecha naranja). Sumar fuerza × distancia ventana por ventana reconstruye todo el perfil (puntos naranjas), barrera incluida, sin esperar a que cruce.',
            )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: how many windows, and how long in each, for a given accuracy.
// ---------------------------------------------------------------------------

function FreeEnergyLab({ lang }: { lang: FigureProps['lang'] }) {
  const [windows, setWindows] = useState(12);
  const [noise, setNoise] = useState(1.5);
  const [barrier, setBarrier] = useState(8);
  const { truth, estimate, barrierEstimate, barrierTrue } = useMemo(() => {
    const rand = seeded(21);
    const xs = Array.from({ length: windows }, (_, i) => -1 + (2 * i) / (windows - 1));
    const forces = xs.map((xi) => meanForce(xi, barrier, DROP) + noise * gaussian(rand));
    const integrated = integrateMeanForce(xs, forces);
    const base = profile(-1, barrier, DROP);
    const estimate: [number, number][] = xs.map((xi, i) => [xi, base + integrated[i]!]);
    const truth: [number, number][] = Array.from({ length: 121 }, (_, i) => {
      const xi = -1 + i / 60;
      return [xi, profile(xi, barrier, DROP)];
    });
    return {
      truth,
      estimate,
      barrierEstimate: Math.max(...estimate.map(([, f]) => f)) - base,
      barrierTrue: profile(0, barrier, DROP) - base,
    };
  }, [windows, noise, barrier]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Windows', 'Ventanas')} value={windows} min={4} max={40} step={1} onChange={setWindows} format={(v) => String(v)} />
        <Slider
          label={tr(lang, 'Noise in each mean force', 'Ruido de cada fuerza media')}
          value={noise}
          min={0}
          max={6}
          step={0.1}
          onChange={setNoise}
          format={(v) => `${v.toFixed(1)} kT/unit`}
          hint={tr(lang, 'Falls as 1/√(sampling time per window).', 'Cae como 1/√(tiempo de muestreo por ventana).')}
        />
        <Slider label={tr(lang, 'True barrier', 'Barrera real')} value={barrier} min={2} max={14} step={1} onChange={setBarrier} format={(v) => `${v} kT`} />
      </div>
      <LinePlot
        series={[
          { name: tr(lang, 'true profile', 'perfil real'), points: truth, color: 'muted' },
          { name: tr(lang, 'integrated mean force', 'fuerza media integrada'), points: estimate, color: 2 },
        ]}
        xLabel={tr(lang, 'reaction coordinate ξ', 'coordenada de reacción ξ')}
        yLabel={tr(lang, 'free energy (kT)', 'energía libre (kT)')}
        label={tr(lang, 'True and estimated free-energy profiles.', 'Perfiles de energía libre real y estimado.')}
      />
      <Caption>
        {tr(
          lang,
          `Estimated barrier: ${barrierEstimate.toFixed(1)} kT (true ${barrierTrue.toFixed(1)} kT, an error of ${(barrierEstimate - barrierTrue).toFixed(1)} kT). Too few windows miss the shape of the top; noisy windows add errors that pile up along the path. At room temperature 1 kT is 0.026 eV, so a 2 kT error already changes a rate by a factor of seven.`,
          `Barrera estimada: ${barrierEstimate.toFixed(1)} kT (la real es ${barrierTrue.toFixed(1)} kT; error de ${(barrierEstimate - barrierTrue).toFixed(1)} kT). Con pocas ventanas se pierde la forma de la cima; las ventanas ruidosas suman errores que se acumulan a lo largo del camino. A temperatura ambiente 1 kT vale 0.026 eV, así que un error de 2 kT ya cambia una velocidad unas siete veces.`,
        )}
      </Caption>
    </div>
  );
}
