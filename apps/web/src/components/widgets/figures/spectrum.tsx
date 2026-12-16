'use client';

import { useMemo, useRef, useState } from 'react';
import { ATOM, Caption, Choice, LinePlot, PlayControls, Scene, Slider, tr, useAnimationClock, usePlaying, type FigureProps } from '../figure-kit';

const C_CM_PER_FS = 2.99792458e-5;
const AMU = 1.66053906660e-27;

/** Harmonic wavenumber (cm^-1) of a bond with force constant k (N/m) and reduced mass mu (amu). */
export const wavenumber = (k: number, mu: number) => Math.sqrt(k / (mu * AMU)) / (2 * Math.PI * 2.99792458e10);

export function SpectrumFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <SpectrumLab lang={lang} /> : <SpectrumConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: a vibrating bond, the trace of its length, and the peak it gives.
// ---------------------------------------------------------------------------

const W = 640;
const H = 330;

function SpectrumConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [isotope, setIsotope] = useState<'H' | 'D'>('H');
  const [k, setK] = useState(760);
  const [second, setSecond] = useState(false);
  const [t, setT] = useState(0);
  const sceneRef = useRef<SVGSVGElement>(null);
  useAnimationClock(playing, (dt) => setT((value) => value + dt), sceneRef);

  const mu = isotope === 'H' ? (16 * 1.008) / 17.008 : (16 * 2.014) / 18.014;
  const nu1 = wavenumber(k, mu);
  const nu2 = 1600; // a slower, bending-like vibration, when shown
  // Shown slowed down: 1000 cm^-1 is drawn as 0.35 oscillations per second.
  const omega = (nu: number) => 2 * Math.PI * nu * 0.00035;
  const displacement = (time: number) => Math.cos(omega(nu1) * time) + (second ? 0.6 * Math.cos(omega(nu2) * time + 0.7) : 0);

  const bond = 70 + 16 * displacement(t);
  const trace = Array.from({ length: 120 }, (_, i) => {
    const time = t - (119 - i) * 0.03;
    return `${330 + i * 2.4},${70 - 22 * displacement(time)}`;
  }).join(' ');
  const sx = (nu: number) => 330 + (nu / 4000) * 290;
  const peak = (nu: number, height: number) =>
    Array.from({ length: 161 }, (_, i) => {
      const x = i * 25;
      const y = height / (1 + ((x - nu) / 40) ** 2);
      return [x, y] as const;
    });
  const spectrum = peak(nu1, 1).map(([x, y], i) => [x, y + (second ? peak(nu2, 0.55)[i]![1] : 0)] as const);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-4">
        <Choice
          label={tr(lang, 'Isotope', 'Isótopo')}
          value={isotope}
          onChange={setIsotope}
          options={[
            { value: 'H', label: 'O–H' },
            { value: 'D', label: 'O–D' },
          ]}
        />
        <Slider label={tr(lang, 'Bond stiffness k', 'Rigidez del enlace k')} value={k} min={300} max={1000} step={10} onChange={setK} format={(v) => `${v} N/m`} />
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={second} onChange={(event) => setSecond(event.target.checked)} />
          {tr(lang, 'Add a slower vibration', 'Agregar una vibración más lenta')}
        </label>
      </div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `A bond vibrating at ${nu1.toFixed(0)} cm⁻¹. Its length over time oscillates, and the spectrum shows a peak at ${nu1.toFixed(0)} cm⁻¹${second ? ' plus a second one at 1600 cm⁻¹' : ''}.`,
          `Un enlace que vibra a ${nu1.toFixed(0)} cm⁻¹. Su longitud oscila en el tiempo y el espectro muestra un pico en ${nu1.toFixed(0)} cm⁻¹${second ? ' y otro en 1600 cm⁻¹' : ''}.`,
        )}
      >
        <text x="20" y="24" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'the bond (slowed down about 10¹³ times)', 'el enlace (unas 10¹³ veces más lento)')}
        </text>
        <g transform="translate(150 150)">
          <line x1={-bond / 2} x2={bond / 2} y1="0" y2="0" stroke="var(--ink-muted)" strokeWidth="3" strokeDasharray="4 3" />
          <circle cx={-bond / 2} r="26" fill={ATOM.O} />
          <text x={-bond / 2} y="5" textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">
            O
          </text>
          <circle cx={bond / 2} r={isotope === 'H' ? 14 : 18} fill={ATOM.H} stroke="var(--ink-muted)" />
          <text x={bond / 2} y="5" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ink)">
            {isotope}
          </text>
        </g>
        <text x="330" y="24" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'bond length over time', 'longitud del enlace en el tiempo')}
        </text>
        <rect x="330" y="32" width="290" height="80" fill="var(--surface)" stroke="var(--line)" />
        <polyline points={trace} fill="none" stroke="var(--series-1)" strokeWidth="2" />
        <text x="330" y="150" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'spectrum: which frequencies are in that trace', 'espectro: qué frecuencias hay en esa traza')}
        </text>
        <rect x="330" y="158" width="290" height="130" fill="var(--surface)" stroke="var(--line)" />
        <polyline
          points={spectrum.map(([x, y]) => `${sx(x)},${284 - y * 110}`).join(' ')}
          fill="none"
          stroke="var(--series-2)"
          strokeWidth="2"
        />
        {[0, 1000, 2000, 3000, 4000].map((nu) => (
          <text key={nu} x={sx(nu)} y="304" textAnchor="middle" fontSize="10" fill="var(--ink-muted)">
            {nu}
          </text>
        ))}
        <text x="475" y="322" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'wavenumber (cm⁻¹)', 'número de onda (cm⁻¹)')}
        </text>
        <text x={sx(nu1)} y={284 - 116} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--ink)">
          {nu1.toFixed(0)}
        </text>
      </Scene>
      <div className="mt-3">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} />
      </div>
      <Caption>
        {tr(
          lang,
          `The frequency of a bond is set by its stiffness and the masses: ν̃ = (1/2πc)·√(k/μ). Replacing H by D doubles the mass at one end, and the peak moves from about 3700 to 2700 cm⁻¹. Isotope shifts like this are how a computed peak is assigned to a bond. With two vibrations the trace looks messy, but the spectrum separates them cleanly.`,
          `La frecuencia de un enlace la fijan su rigidez y las masas: ν̃ = (1/2πc)·√(k/μ). Cambiar H por D duplica la masa de un extremo y el pico pasa de unos 3700 a 2700 cm⁻¹. Corrimientos isotópicos como este sirven para asignar un pico calculado a un enlace. Con dos vibraciones la traza se ve revuelta, pero el espectro las separa con claridad.`,
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: a model velocity autocorrelation function and its spectrum, with the
// correlation length that sets the resolution.
// ---------------------------------------------------------------------------

/** Windowed cosine transform of a correlation function sampled every dt fs, at the given wavenumbers. */
export function cosineSpectrum(corr: number[], dtFs: number, wavenumbers: number[]): number[] {
  const n = corr.length;
  return wavenumbers.map((nu) => {
    const w = 2 * Math.PI * C_CM_PER_FS * nu;
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const hann = 0.5 * (1 + Math.cos((Math.PI * i) / n));
      sum += corr[i]! * hann * Math.cos(w * i * dtFs) * (i === 0 ? 0.5 : 1);
    }
    return sum * dtFs;
  });
}

function SpectrumLab({ lang }: { lang: FigureProps['lang'] }) {
  const [nu1, setNu1] = useState(800);
  const [nu2, setNu2] = useState(1750);
  const [damping, setDamping] = useState(400);
  const [length, setLength] = useState(600);
  const { corr, spectrum } = useMemo(() => {
    const dt = 1;
    const n = Math.round(length / dt);
    const values = Array.from({ length: n }, (_, i) => {
      const tau = i * dt;
      return (0.5 * Math.cos(2 * Math.PI * C_CM_PER_FS * nu1 * tau) + 0.5 * Math.cos(2 * Math.PI * C_CM_PER_FS * nu2 * tau)) * Math.exp(-tau / damping);
    });
    const grid = Array.from({ length: 301 }, (_, i) => i * 10);
    const s = cosineSpectrum(values, dt, grid);
    const max = Math.max(...s);
    return {
      corr: values.map((v, i) => [i * dt, v] as [number, number]),
      spectrum: grid.map((nu, i) => [nu, s[i]! / max] as [number, number]),
    };
  }, [nu1, nu2, damping, length]);
  const resolution = 1 / (C_CM_PER_FS * length);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Vibration 1', 'Vibración 1')} value={nu1} min={200} max={3000} step={10} onChange={setNu1} format={(v) => `${v} cm⁻¹`} />
        <Slider label={tr(lang, 'Vibration 2', 'Vibración 2')} value={nu2} min={200} max={3000} step={10} onChange={setNu2} format={(v) => `${v} cm⁻¹`} />
        <Slider label={tr(lang, 'Memory (decay time)', 'Memoria (tiempo de decaimiento)')} value={damping} min={50} max={2000} step={50} onChange={setDamping} format={(v) => `${v} fs`} />
        <Slider label={tr(lang, 'Correlation length', 'Longitud de correlación')} value={length} min={100} max={2000} step={50} onChange={setLength} format={(v) => `${v} fs`} />
      </div>
      <LinePlot
        series={[{ name: 'C(τ)', points: corr }]}
        xLabel={tr(lang, 'lag τ (fs)', 'retraso τ (fs)')}
        yLabel="C(τ)"
        height={200}
        label={tr(lang, 'Model velocity autocorrelation function.', 'Función de autocorrelación de velocidades modelo.')}
      />
      <LinePlot
        series={[{ name: tr(lang, 'spectrum', 'espectro'), points: spectrum, color: 2 }]}
        xLabel={tr(lang, 'wavenumber (cm⁻¹)', 'número de onda (cm⁻¹)')}
        yLabel={tr(lang, 'intensity (normalized)', 'intensidad (normalizada)')}
        markers={[
          { x: nu1, label: `${nu1}` },
          { x: nu2, label: `${nu2}` },
        ]}
        height={220}
        label={tr(lang, 'Spectrum from the cosine transform of the autocorrelation function.', 'Espectro de la transformada coseno de la función de autocorrelación.')}
      />
      <Caption>
        {tr(
          lang,
          `Resolution about 1/(c·τ_max) = ${resolution.toFixed(0)} cm⁻¹. Move the two vibrations closer than that and they merge into one peak; lengthen the correlation (which needs a longer trajectory) and they separate again. A short memory broadens every peak, whatever the correlation length.`,
          `Resolución de unos 1/(c·τ_max) = ${resolution.toFixed(0)} cm⁻¹. Acerca las dos vibraciones a menos de eso y se funden en un solo pico; alarga la correlación (lo que pide una trayectoria más larga) y vuelven a separarse. Una memoria corta ensancha todos los picos, sin importar la longitud de correlación.`,
        )}
      </Caption>
    </div>
  );
}
