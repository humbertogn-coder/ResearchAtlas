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
  useSimulation,
  type FigureProps,
} from '../figure-kit';

/** Four synthetic species, the same as in the intermediate lesson (reduction free energies in eV). */
export const SPECIES = [
  { key: 'D', en: 'salt anion D', es: 'anión de la sal D', dG: -3.1, color: ATOM.S },
  { key: 'C', en: 'additive C', es: 'aditivo C', dG: -2.85, color: ATOM.F },
  { key: 'B', en: 'solvent B', es: 'disolvente B', dG: -2.25, color: ATOM.O },
  { key: 'A', en: 'solvent A', es: 'disolvente A', dG: -2.05, color: ATOM.C },
] as const;

/** Reduction potential versus Li/Li+ of a one-electron reduction: E = -dG - E_abs(Li/Li+). */
export const potentialVsLi = (dG: number, sheAbsolute = 4.44) => -dG - (sheAbsolute - 3.04);

export function ReductionFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <ReductionLab lang={lang} /> : <ReductionConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: the electrode potential falls; every time the electrons in the
// metal rise above a species' level, that species takes an electron.
// ---------------------------------------------------------------------------

const W = 640;
const H = 330;
const TOP = 30;
const BOTTOM = 300;
const V_MAX = 3;
const yOf = (volts: number) => TOP + (volts / V_MAX) * (BOTTOM - TOP); // 0 V at the top: higher electron energy

interface Flight {
  species: number;
  progress: number;
}

function createWorld() {
  return { potential: V_MAX, reduced: [false, false, false, false], flights: [] as Flight[], order: [] as number[], hold: 0 };
}
const view = (w: ReturnType<typeof createWorld>) => ({
  potential: w.potential,
  reduced: w.reduced.slice(),
  flights: w.flights.map((f) => ({ ...f })),
  order: w.order.slice(),
});

function ReductionConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const sim = useSimulation(createWorld, view);
  const sceneRef = useRef<SVGSVGElement>(null);
  const levels = SPECIES.map((s) => potentialVsLi(s.dG));

  const advance = (dt: number, target?: number) => {
    const w = sim.get();
    if (target !== undefined) w.potential = target;
    else if (w.potential > 0) w.potential = Math.max(0, w.potential - dt * 0.25);
    else {
      w.hold += dt;
      if (w.hold > 4) Object.assign(w, createWorld());
    }
    levels.forEach((level, index) => {
      if (!w.reduced[index] && w.potential <= level) {
        w.reduced[index] = true;
        w.order.push(index);
        w.flights.push({ species: index, progress: 0 });
      }
      if (w.reduced[index] && w.potential > level + 0.05) {
        // Moving the slider back up: the species is shown as not reduced again.
        w.reduced[index] = false;
        w.order = w.order.filter((i) => i !== index);
      }
    });
    for (const flight of w.flights) flight.progress = Math.min(1, flight.progress + dt * 1.6);
    w.flights = w.flights.filter((f) => f.progress < 1 || w.reduced[f.species]);
    sim.publish();
  };
  useAnimationClock(playing, (dt) => advance(dt), sceneRef);
  const state = sim.state;
  const fermiY = yOf(state.potential);

  return (
    <div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Energy diagram. The electrode is at ${state.potential.toFixed(2)} V versus Li/Li+. Species reduced so far: ${state.order.map((i) => SPECIES[i]!.en).join(', ') || 'none'}.`,
          `Diagrama de energía. El electrodo está a ${state.potential.toFixed(2)} V frente a Li/Li+. Especies reducidas hasta ahora: ${state.order.map((i) => SPECIES[i]!.es).join(', ') || 'ninguna'}.`,
        )}
      >
        <text x="16" y="18" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, '↑ electron energy', '↑ energía del electrón')}
        </text>
        {/* Electrode: a sea of electrons filled up to the Fermi level. */}
        <rect x="40" y={TOP} width="150" height={BOTTOM - TOP} fill="var(--surface)" stroke="var(--line-strong)" />
        <rect x="40" y={fermiY} width="150" height={Math.max(0, BOTTOM - fermiY)} fill="var(--series-1)" opacity="0.28" />
        <line x1="40" x2="190" y1={fermiY} y2={fermiY} stroke="var(--series-1)" strokeWidth="2.5" />
        <text x="115" y={Math.max(TOP + 12, fermiY - 6)} textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'electrons in the anode', 'electrones del ánodo')}
        </text>
        <text x="115" y={BOTTOM + 18} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">
          {state.potential.toFixed(2)} V vs Li/Li⁺
        </text>
        {/* Potential scale. */}
        {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => (
          <g key={v}>
            <line x1="196" x2="202" y1={yOf(v)} y2={yOf(v)} stroke="var(--ink-muted)" />
            <text x="206" y={yOf(v)} dy="0.32em" fontSize="10" fill="var(--ink-muted)">
              {v.toFixed(1)} V
            </text>
          </g>
        ))}
        {/* Empty levels of the species: reduced when the Fermi level rises above them. */}
        {SPECIES.map((species, index) => {
          const y = yOf(levels[index]!);
          const done = state.reduced[index];
          const x = 300 + index * 85;
          return (
            <g key={species.key}>
              <line x1={x - 30} x2={x + 30} y1={y} y2={y} stroke={done ? 'var(--ok)' : 'var(--ink)'} strokeWidth="2.5" strokeDasharray={done ? undefined : '5 3'} />
              <g transform={`translate(${x} ${y - 26})`}>
                {done ? (
                  <>
                    <circle cx="-9" r="6" fill={species.color} opacity="0.85" />
                    <circle cx="9" cy="3" r="5" fill={species.color} opacity="0.85" />
                    <text y="-11" textAnchor="middle" fontSize="10" fill="var(--ok)">
                      {tr(lang, 'reduced', 'reducida')}
                    </text>
                  </>
                ) : (
                  <circle r="9" fill={species.color} stroke="var(--surface)" strokeWidth="1.5" />
                )}
              </g>
              <text x={x} y={y + 16} textAnchor="middle" fontSize="11" fill="var(--ink)">
                {lang === 'es' ? species.es : species.en}
              </text>
              <text x={x} y={y + 29} textAnchor="middle" fontSize="10" fill="var(--ink-muted)">
                {levels[index]!.toFixed(2)} V
              </text>
            </g>
          );
        })}
        {state.flights.map((flight) =>
          flight.progress < 1 ? (
            <circle
              key={flight.species}
              cx={190 + (300 + flight.species * 85 - 190) * flight.progress}
              cy={fermiY + (yOf(levels[flight.species]!) - fermiY) * flight.progress}
              r="5"
              fill="var(--series-1)"
            />
          ) : null,
        )}
      </Scene>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset} />
        <Slider
          label={tr(lang, 'Electrode potential', 'Potencial del electrodo')}
          value={Number(state.potential.toFixed(2))}
          min={0}
          max={V_MAX}
          step={0.05}
          onChange={(value) => {
            setPlaying(false);
            advance(0, value);
          }}
          format={(v) => `${v.toFixed(2)} V vs Li/Li⁺`}
        />
      </div>
      <p className="mt-2 text-sm" aria-live="polite">
        {tr(lang, 'Order of reduction so far: ', 'Orden de reducción hasta ahora: ')}
        <strong>{state.order.map((i) => (lang === 'es' ? SPECIES[i]!.es : SPECIES[i]!.en)).join(' → ') || tr(lang, 'none yet', 'ninguna todavía')}</strong>
      </p>
      <Caption>
        {tr(
          lang,
          'Lowering the electrode potential raises the energy of the electrons in it. A species takes an electron once the electrons are above its empty level, that is, once the electrode potential is below its reduction potential. The four species and their values are synthetic.',
          'Bajar el potencial del electrodo sube la energía de sus electrones. Una especie toma un electrón cuando los electrones quedan por encima de su nivel vacío, es decir, cuando el potencial del electrodo es menor que su potencial de reducción. Las cuatro especies y sus valores son sintéticos.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: from reduction free energies to potentials, and the fraction of each
// species that is reduced at equilibrium as the electrode potential falls.
// ---------------------------------------------------------------------------

const KT = 0.025852; // eV at 300 K

function ReductionLab({ lang }: { lang: FigureProps['lang'] }) {
  const [energies, setEnergies] = useState<number[]>(SPECIES.map((s) => s.dG));
  const [convention, setConvention] = useState<'4.44' | '4.28'>('4.44');
  const [electrode, setElectrode] = useState(1.0);
  const she = Number(convention);
  const potentials = energies.map((dG) => potentialVsLi(dG, she));

  const series = useMemo(
    () =>
      potentials.map((e0, index) => ({
        name: `${lang === 'es' ? SPECIES[index]!.es : SPECIES[index]!.en} (${e0.toFixed(2)} V)`,
        color: ([1, 2, 'accent', 'muted'] as const)[index],
        dashed: index >= 2,
        points: Array.from({ length: 121 }, (_, i) => {
          const u = 3 - i * 0.025;
          return [u, 1 / (1 + Math.exp((u - e0) / KT))] as [number, number];
        }),
      })),
    [potentials, lang],
  );
  const reducedNow = potentials
    .map((e0, index) => ({ e0, index }))
    .filter(({ e0 }) => electrode < e0)
    .sort((a, b) => b.e0 - a.e0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        {SPECIES.map((species, index) => (
          <Slider
            key={species.key}
            label={`ΔG_red, ${lang === 'es' ? species.es : species.en}`}
            value={energies[index]!}
            min={-3.6}
            max={-1.6}
            step={0.05}
            onChange={(value) => setEnergies(energies.map((e, i) => (i === index ? value : e)))}
            format={(v) => `${v.toFixed(2)} eV`}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Choice
          label={tr(lang, 'Absolute potential of the hydrogen electrode', 'Potencial absoluto del electrodo de hidrógeno')}
          value={convention}
          onChange={setConvention}
          options={[
            { value: '4.44', label: 'SHE = 4.44 V' },
            { value: '4.28', label: 'SHE = 4.28 V' },
          ]}
        />
        <Slider label={tr(lang, 'Electrode potential', 'Potencial del electrodo')} value={electrode} min={0} max={3} step={0.05} onChange={setElectrode} format={(v) => `${v.toFixed(2)} V vs Li/Li⁺`} />
      </div>
      <LinePlot
        series={series}
        xDomain={[0, 3]}
        yDomain={[0, 1]}
        markers={[{ x: electrode, label: tr(lang, 'electrode', 'electrodo') }]}
        xLabel={tr(lang, 'electrode potential (V vs Li/Li⁺)', 'potencial del electrodo (V vs Li/Li⁺)')}
        yLabel={tr(lang, 'fraction reduced', 'fracción reducida')}
        label={tr(lang, 'Equilibrium fraction of each species that is reduced, against electrode potential.', 'Fracción de cada especie reducida en equilibrio, frente al potencial del electrodo.')}
      />
      <Caption>
        {tr(
          lang,
          `E vs Li/Li⁺ = −ΔG_red/e − ${(she - 3.04).toFixed(2)} V. At ${electrode.toFixed(2)} V these can be reduced, first to last: ${reducedNow.map(({ index }) => SPECIES[index]!.en).join(', ') || 'none'}. Changing the convention shifts every potential by the same amount, so the order never changes. Each curve rises over about 0.1 V because kT/e is 26 mV at room temperature.`,
          `E vs Li/Li⁺ = −ΔG_red/e − ${(she - 3.04).toFixed(2)} V. A ${electrode.toFixed(2)} V pueden reducirse, de la primera a la última: ${reducedNow.map(({ index }) => SPECIES[index]!.es).join(', ') || 'ninguna'}. Cambiar la convención desplaza todos los potenciales por igual, así que el orden nunca cambia. Cada curva sube en unos 0.1 V porque kT/e vale 26 mV a temperatura ambiente.`,
        )}
      </Caption>
    </div>
  );
}
