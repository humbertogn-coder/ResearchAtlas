'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ATOM,
  Caption,
  LinePlot,
  PlayControls,
  Scene,
  Slider,
  tr,
  useAnimationClock,
  usePlaying,
  useSimulation,
  type FigureProps,
} from '../figure-kit';

/** Free energies (eV, at U = 0 vs RHE) of H2O + *, OH*, O*, OOH* and O2 for the synthetic oxide A of the intermediate lesson. */
export const OXIDE_A = [0, 0.9, 2.4, 4.1, 4.92];

/** Step free energies at potential U: each step releases one proton–electron pair. */
export const stepsAt = (levels: number[], potential: number) => levels.slice(1).map((g, i) => g - levels[i]! - potential);
export const limitingPotential = (levels: number[]) => Math.max(...stepsAt(levels, 0));

export function OerFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <OerLab lang={lang} /> : <OerConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: one active site cycling through the four steps. A step only goes
// ahead when it is downhill at the applied potential.
// ---------------------------------------------------------------------------

const W = 640;
const H = 320;
const LABELS = ['H₂O', 'OH*', 'O*', 'OOH*', 'O₂'];

function createWorld() {
  return { state: 0, progress: 0, produced: 0, released: [] as { id: number; x: number; y: number; kind: 'H' | 'O2' }[], nextId: 1 };
}
type World = ReturnType<typeof createWorld>;
const snapshot = (w: World) => ({ state: w.state, progress: w.progress, produced: w.produced, released: w.released.map((r) => ({ ...r })) });

function Adsorbate({ state }: { state: number }) {
  // The species bound to the site, drawn above it.
  if (state === 0)
    return (
      <g transform="translate(0 -60)">
        <circle r="11" fill={ATOM.O} />
        <circle cx="-10" cy="-8" r="6" fill={ATOM.H} stroke="var(--ink-muted)" />
        <circle cx="10" cy="-8" r="6" fill={ATOM.H} stroke="var(--ink-muted)" />
      </g>
    );
  if (state === 1)
    return (
      <g transform="translate(0 -38)">
        <circle r="11" fill={ATOM.O} />
        <circle cy="-15" r="6" fill={ATOM.H} stroke="var(--ink-muted)" />
      </g>
    );
  if (state === 2) return <circle cy="-38" r="11" fill={ATOM.O} />;
  if (state === 3)
    return (
      <g transform="translate(0 -38)">
        <circle r="11" fill={ATOM.O} />
        <circle cx="12" cy="-16" r="11" fill={ATOM.O} />
        <circle cx="24" cy="-30" r="6" fill={ATOM.H} stroke="var(--ink-muted)" />
      </g>
    );
  return null;
}

function OerConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [potential, setPotential] = useState(1.23);
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);
  const steps = stepsAt(OXIDE_A, potential);
  const uphill = steps.findIndex((dg) => dg > 0.02);

  useAnimationClock(
    playing,
    (dt) => {
      const w = sim.get();
      const next = w.state % 4;
      if (steps[next]! <= 0.02) {
        w.progress += dt * 1.4;
        if (w.progress >= 1) {
          w.progress = 0;
          w.released.push({ id: w.nextId++, x: 0, y: -40, kind: 'H' });
          if (next === 3) {
            w.produced += 1;
            w.released.push({ id: w.nextId++, x: 0, y: -60, kind: 'O2' });
          }
          w.state = next === 3 ? 0 : next + 1;
        }
      }
      for (const r of w.released) {
        r.y -= dt * 60;
        r.x += dt * (r.kind === 'H' ? 50 : 0);
      }
      w.released = w.released.filter((r) => r.y > -200);
      sim.publish();
    },
    sceneRef,
  );

  const s = sim.state;
  const gx = (i: number) => 330 + i * 58;
  const gy = (g: number) => 150 - g * 25; // covers +5 eV (U = 0) down to -4 eV (U = 2.2 V)
  const levelsAtU = OXIDE_A.map((g, i) => g - i * potential);

  return (
    <div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Oxygen evolution at ${potential.toFixed(2)} V. ${uphill >= 0 ? `Step ${uphill + 1} is still uphill by ${steps[uphill]!.toFixed(2)} eV, so the cycle stops there.` : 'All four steps are downhill and oxygen is produced.'}`,
          `Evolución de oxígeno a ${potential.toFixed(2)} V. ${uphill >= 0 ? `El paso ${uphill + 1} sigue cuesta arriba por ${steps[uphill]!.toFixed(2)} eV, así que el ciclo se detiene ahí.` : 'Los cuatro pasos van cuesta abajo y se produce oxígeno.'}`,
        )}
      >
        {/* Surface and site */}
        <rect x="20" y="230" width="260" height="60" fill="var(--ink-muted)" opacity="0.35" />
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={i} cx={40 + i * 44} cy="230" r="14" fill="var(--ink-muted)" opacity="0.7" />
        ))}
        <g transform="translate(150 230)">
          <circle r="16" fill="var(--accent)" />
          <text y="4" textAnchor="middle" fontSize="10" fill="var(--on-accent)" fontWeight="600">
            M
          </text>
          <g opacity={1 - s.progress * 0.5}>
            <Adsorbate state={s.state} />
          </g>
          {s.released.map((r) =>
            r.kind === 'H' ? (
              <g key={r.id} transform={`translate(${r.x} ${r.y})`}>
                <text fontSize="11" fill="var(--ink)">
                  H⁺ + e⁻
                </text>
              </g>
            ) : (
              <g key={r.id} transform={`translate(${r.x - 30} ${r.y})`}>
                <circle r="9" fill={ATOM.O} />
                <circle cx="14" r="9" fill={ATOM.O} />
              </g>
            ),
          )}
        </g>
        <text x="150" y="306" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, `now: ${LABELS[s.state]} · O₂ made: ${s.produced}`, `ahora: ${LABELS[s.state]} · O₂ producido: ${s.produced}`)}
        </text>
        {/* Staircase */}
        <text x="330" y="18" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'free energy (eV) at the applied potential', 'energía libre (eV) al potencial aplicado')}
        </text>
        <line x1="320" x2="320" y1={gy(5)} y2={gy(-4)} stroke="var(--line-strong)" />
        {[-4, -2, 0, 2, 4].map((g) => (
          <text key={g} x="314" y={gy(g)} dy="0.32em" textAnchor="end" fontSize="10" fill="var(--ink-muted)">
            {g}
          </text>
        ))}
        {levelsAtU.map((g, i) => (
          <g key={i}>
            <line x1={gx(i)} x2={gx(i) + 40} y1={gy(g)} y2={gy(g)} stroke={i === s.state ? 'var(--accent)' : 'var(--ink)'} strokeWidth="3" />
            {i < 4 ? (
              <line
                x1={gx(i) + 40}
                x2={gx(i + 1)}
                y1={gy(g)}
                y2={gy(levelsAtU[i + 1]!)}
                stroke={i === uphill ? 'var(--danger)' : 'var(--ink-muted)'}
                strokeWidth={i === uphill ? 2.5 : 1.2}
                strokeDasharray="4 3"
              />
            ) : null}
            <text x={gx(i) + 20} y={gy(g) + 15} textAnchor="middle" fontSize="10" fill="var(--ink)">
              {LABELS[i]}
            </text>
          </g>
        ))}
      </Scene>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset} />
        <Slider
          label={tr(lang, 'Applied potential U', 'Potencial aplicado U')}
          value={potential}
          min={0}
          max={2.2}
          step={0.01}
          onChange={setPotential}
          format={(v) => `${v.toFixed(2)} V vs RHE`}
        />
      </div>
      <p className="mt-2 text-sm" aria-live="polite">
        {uphill >= 0
          ? tr(lang, `Stuck at step ${uphill + 1}: uphill by ${steps[uphill]!.toFixed(2)} eV. Raise the potential.`, `Atorado en el paso ${uphill + 1}: cuesta arriba por ${steps[uphill]!.toFixed(2)} eV. Sube el potencial.`)
          : tr(lang, `Every step is downhill: the site turns water into oxygen. Overpotential needed: ${(limitingPotential(OXIDE_A) - 1.23).toFixed(2)} V.`, `Todos los pasos van cuesta abajo: el sitio convierte agua en oxígeno. Sobrepotencial necesario: ${(limitingPotential(OXIDE_A) - 1.23).toFixed(2)} V.`)}
      </p>
      <Caption>
        {tr(
          lang,
          'Each step removes one proton and one electron, so raising the potential by 1 V lowers every step by 1 eV. Even at the equilibrium potential, 1.23 V, this site is stuck because its steps are unequal. The values belong to a synthetic oxide.',
          'Cada paso quita un protón y un electrón, así que subir el potencial 1 V baja cada paso 1 eV. Incluso al potencial de equilibrio, 1.23 V, este sitio se atora porque sus pasos son desiguales. Los valores corresponden a un óxido sintético.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: set the adsorption free energies, find the limiting step.
// ---------------------------------------------------------------------------

const staircase = (levels: number[]) => levels.flatMap((g, i) => [[i, g], [i + 0.7, g]] as [number, number][]);

function OerLab({ lang }: { lang: FigureProps['lang'] }) {
  const [gOH, setGOH] = useState(0.9);
  const [gO, setGO] = useState(2.4);
  const [gOOH, setGOOH] = useState(4.1);
  const [scaling, setScaling] = useState(false);
  const [potential, setPotential] = useState(1.23);
  const ooh = scaling ? gOH + 3.2 : gOOH;
  const levels = [0, gOH, gO, ooh, 4.92];
  const steps = stepsAt(levels, 0);
  const uL = Math.max(...steps);
  const limiting = steps.indexOf(uL);
  const series = useMemo(
    () => [
      { name: 'U = 0 V', points: staircase(levels), color: 'muted' as const },
      { name: `U = ${potential.toFixed(2)} V`, points: staircase(levels.map((g, i) => g - i * potential)), color: 1 as const },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gOH, gO, ooh, potential],
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label="G(OH*)" value={gOH} min={0} max={2.5} step={0.05} onChange={setGOH} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider label="G(O*)" value={gO} min={0.5} max={4} step={0.05} onChange={setGO} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider label="G(OOH*)" value={ooh} min={2.5} max={5.5} step={0.05} onChange={setGOOH} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider label={tr(lang, 'Applied potential U', 'Potencial aplicado U')} value={potential} min={0} max={2.5} step={0.01} onChange={setPotential} format={(v) => `${v.toFixed(2)} V`} />
      </div>
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={scaling} onChange={(event) => setScaling(event.target.checked)} />
        {tr(lang, 'Impose the scaling relation G(OOH*) = G(OH*) + 3.2 eV', 'Imponer la relación de escala G(OOH*) = G(OH*) + 3.2 eV')}
      </label>
      <LinePlot
        series={series}
        xLabel={tr(lang, 'reaction step (0 H₂O, 1 OH*, 2 O*, 3 OOH*, 4 O₂)', 'paso de reacción (0 H₂O, 1 OH*, 2 O*, 3 OOH*, 4 O₂)')}
        yLabel={tr(lang, 'free energy (eV)', 'energía libre (eV)')}
        xDomain={[0, 4.7]}
        label={tr(lang, 'Free-energy staircase at zero and at the chosen potential.', 'Escalera de energía libre a cero y al potencial elegido.')}
      />
      <Caption>
        {tr(
          lang,
          `Steps at 0 V: ${steps.map((dg) => dg.toFixed(2)).join(', ')} eV. Limiting potential U_L = ${uL.toFixed(2)} V (step ${limiting + 1}), overpotential η = ${(uL - 1.23).toFixed(2)} V. With the scaling relation on, steps 2 and 3 add up to 3.2 eV, so η cannot fall below about 0.37 V however you move the other energies.`,
          `Pasos a 0 V: ${steps.map((dg) => dg.toFixed(2)).join(', ')} eV. Potencial límite U_L = ${uL.toFixed(2)} V (paso ${limiting + 1}), sobrepotencial η = ${(uL - 1.23).toFixed(2)} V. Con la relación de escala activada, los pasos 2 y 3 suman 3.2 eV, así que η no baja de unos 0.37 V por más que muevas las otras energías.`,
        )}
      </Caption>
    </div>
  );
}
