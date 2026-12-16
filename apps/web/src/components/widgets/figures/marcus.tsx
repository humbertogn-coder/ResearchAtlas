'use client';

import { useMemo, useRef, useState } from 'react';
import {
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

const HBAR_EV_S = 6.582119569e-16;
const KB_EV = 8.617333262e-5;

/** Marcus activation free energy (eV). */
export const marcusBarrier = (lambda: number, dG: number) => (dG + lambda) ** 2 / (4 * lambda);

/** Nonadiabatic Marcus rate (1/s) for coupling H, reorganization energy lambda and driving force dG (all eV) at temperature T (K). */
export function marcusRate(coupling: number, lambda: number, dG: number, temperature: number): number {
  const kT = KB_EV * temperature;
  return ((2 * Math.PI) / HBAR_EV_S) * coupling ** 2 * (1 / Math.sqrt(4 * Math.PI * lambda * kT)) * Math.exp(-marcusBarrier(lambda, dG) / kT);
}

export function MarcusFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <MarcusLab lang={lang} /> : <MarcusConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: the nuclear coordinate jiggles on the parabola of the current
// state; when it reaches the crossing point, the electron can hop.
// ---------------------------------------------------------------------------

const W = 640;
const H = 330;

function gaussian(rand: () => number) {
  return Math.sqrt(-2 * Math.log(Math.max(1e-12, rand()))) * Math.cos(2 * Math.PI * rand());
}

function createWorld() {
  return { rand: seeded(17), q: 0, onAcceptor: false, hops: 0, flash: 0, hop: 0, time: 0 };
}
type World = ReturnType<typeof createWorld>;
const snapshot = (w: World) => ({ q: w.q, onAcceptor: w.onAcceptor, hops: w.hops, flash: w.flash, hop: w.hop, time: w.time });

function MarcusConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [lambda, setLambda] = useState(0.6);
  const [dG, setDG] = useState(-0.2);
  const [kT, setKT] = useState(0.06);
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);
  const crossing = (lambda + dG) / (2 * lambda);

  useAnimationClock(
    playing,
    (dt) => {
      const w = sim.get();
      w.time += dt;
      const substeps = 30;
      const h = (dt * 3) / substeps;
      for (let k = 0; k < substeps; k += 1) {
        const center = w.onAcceptor ? 1 : 0;
        const force = -2 * lambda * (w.q - center);
        const before = w.q - crossing;
        w.q += (force / kT) * h * 0.05 + Math.sqrt(2 * h * 0.05) * gaussian(w.rand);
        const after = w.q - crossing;
        // Crossing the intersection: the electron transfers with a fixed probability (weak coupling).
        if (before * after < 0 && w.rand() < 0.5) {
          w.onAcceptor = !w.onAcceptor;
          w.hops += 1;
          w.flash = 1;
          w.hop = 0;
        }
      }
      w.flash = Math.max(0, w.flash - dt * 2);
      w.hop = Math.min(1, w.hop + dt * 3);
      sim.publish();
    },
    sceneRef,
  );

  const s = sim.state;
  const qx = (q: number) => 330 + ((q + 0.6) / 2.2) * 290;
  const gMax = Math.max(lambda * 1.2, 0.6);
  const gMin = Math.min(dG, 0) - 0.1;
  const gy = (g: number) => 300 - ((g - gMin) / (gMax - gMin)) * 230;
  const parabola = (center: number, offset: number) =>
    Array.from({ length: 101 }, (_, i) => {
      const q = -0.6 + (i / 100) * 2.2;
      return `${qx(q)},${gy(lambda * (q - center) ** 2 + offset)}`;
    }).join(' ');
  const ballG = s.onAcceptor ? lambda * (s.q - 1) ** 2 + dG : lambda * s.q ** 2;
  const barrier = marcusBarrier(lambda, dG);
  const electronX = s.onAcceptor ? 70 + 160 * s.hop : 230 - 160 * s.hop;
  const pos = s.hops === 0 ? 70 : electronX;

  return (
    <div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Electron transfer between two sites. Reorganization energy ${lambda.toFixed(2)} eV, driving force ${dG.toFixed(2)} eV, barrier ${barrier.toFixed(3)} eV. Hops so far: ${s.hops}.`,
          `Transferencia electrónica entre dos sitios. Energía de reorganización ${lambda.toFixed(2)} eV, fuerza impulsora ${dG.toFixed(2)} eV, barrera ${barrier.toFixed(3)} eV. Saltos hasta ahora: ${s.hops}.`,
        )}
      >
        {/* The two sites and the electron */}
        <text x="20" y="24" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'donor and acceptor', 'donador y aceptor')}
        </text>
        {[70, 230].map((x, i) => (
          <g key={x} transform={`translate(${x} 110)`}>
            <circle r={36 + (i === (s.onAcceptor ? 1 : 0) ? 4 * Math.sin(s.time * 6) : 0)} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
            <text y="56" textAnchor="middle" fontSize="11" fill="var(--ink)">
              {i === 0 ? tr(lang, 'donor', 'donador') : tr(lang, 'acceptor', 'aceptor')}
            </text>
          </g>
        ))}
        <circle cx={pos} cy="110" r="9" fill="var(--series-1)" />
        <text x={pos} y="114" textAnchor="middle" fontSize="9" fill="#fff">
          e⁻
        </text>
        {s.flash > 0 ? <circle cx="150" cy="110" r={30 + 40 * (1 - s.flash)} fill="none" stroke="var(--series-2)" opacity={s.flash} strokeWidth="3" /> : null}
        <text x="150" y="220" textAnchor="middle" fontSize="12" fill="var(--ink)">
          {tr(lang, `hops: ${s.hops}`, `saltos: ${s.hops}`)}
        </text>
        {/* Parabolas */}
        <text x="330" y="24" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'free energy along the nuclear coordinate', 'energía libre a lo largo de la coordenada nuclear')}
        </text>
        <defs>
          <clipPath id="marcus-plot">
            <rect x="325" y="34" width="300" height="270" />
          </clipPath>
        </defs>
        <g clipPath="url(#marcus-plot)">
          <polyline points={parabola(0, 0)} fill="none" stroke="var(--series-1)" strokeWidth="2" />
          <polyline points={parabola(1, dG)} fill="none" stroke="var(--series-2)" strokeWidth="2" strokeDasharray="6 4" />
        </g>
        <line x1={qx(crossing)} x2={qx(crossing)} y1={gy(lambda * crossing ** 2)} y2={gy(gMin)} stroke="var(--ink-muted)" strokeDasharray="3 3" />
        <text x={qx(crossing)} y={gy(lambda * crossing ** 2) - 8} textAnchor="middle" fontSize="10" fill="var(--ink)">
          ΔG‡ = {barrier.toFixed(2)} eV
        </text>
        <text x={qx(0)} y="318" textAnchor="middle" fontSize="10" fill="var(--series-1)">
          {tr(lang, 'electron on donor', 'electrón en el donador')}
        </text>
        <text x={qx(1)} y="318" textAnchor="middle" fontSize="10" fill="var(--series-2)">
          {tr(lang, 'electron on acceptor', 'electrón en el aceptor')}
        </text>
        <circle cx={qx(Math.max(-0.6, Math.min(1.6, s.q)))} cy={gy(ballG) - 7} r="7" fill={s.onAcceptor ? 'var(--series-2)' : 'var(--series-1)'} stroke="var(--surface)" strokeWidth="1.5" />
      </Scene>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset} />
        <Slider label={tr(lang, 'Reorganization energy λ', 'Energía de reorganización λ')} value={lambda} min={0.2} max={1.5} step={0.05} onChange={setLambda} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider label={tr(lang, 'Driving force ΔG', 'Fuerza impulsora ΔG')} value={dG} min={-1.5} max={0.3} step={0.05} onChange={setDG} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider
          label={tr(lang, 'Thermal energy kT', 'Energía térmica kT')}
          value={kT}
          min={0.025}
          max={0.15}
          step={0.005}
          onChange={setKT}
          format={(v) => `${v.toFixed(3)} eV`}
          hint={tr(lang, 'Room temperature is 0.026 eV; larger values speed up the animation.', 'La temperatura ambiente es 0.026 eV; valores mayores aceleran la animación.')}
        />
      </div>
      <Caption>
        {tr(
          lang,
          'The ball is the arrangement of the atoms around the electron. It jiggles on the parabola of the current state; only where the two parabolas cross can the electron jump without breaking energy conservation. A larger λ or a smaller driving force raises the crossing point and hops become rare. Push ΔG below −λ and the crossing climbs again: the inverted region.',
          'La bola es el arreglo de los átomos alrededor del electrón. Se agita sobre la parábola del estado actual; solo donde se cruzan las dos parábolas puede el electrón saltar sin violar la conservación de la energía. Un λ mayor o una fuerza impulsora menor suben el punto de cruce y los saltos se vuelven raros. Lleva ΔG por debajo de −λ y el cruce vuelve a subir: la región invertida.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: the Marcus rate against driving force, with the inverted region.
// ---------------------------------------------------------------------------

function MarcusLab({ lang }: { lang: FigureProps['lang'] }) {
  const [lambda, setLambda] = useState(0.7);
  const [coupling, setCoupling] = useState(10);
  const [temperature, setTemperature] = useState(300);
  const [dG, setDG] = useState(-0.3);
  const curve = useMemo(
    () =>
      Array.from({ length: 121 }, (_, i) => {
        const minusDG = i / 50;
        return [minusDG, marcusRate(coupling / 1000, lambda, -minusDG, temperature)] as [number, number];
      }),
    [lambda, coupling, temperature],
  );
  const rate = marcusRate(coupling / 1000, lambda, dG, temperature);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Reorganization energy λ', 'Energía de reorganización λ')} value={lambda} min={0.1} max={1.6} step={0.05} onChange={setLambda} format={(v) => `${v.toFixed(2)} eV`} />
        <Slider label={tr(lang, 'Electronic coupling H', 'Acoplamiento electrónico H')} value={coupling} min={1} max={50} step={1} onChange={setCoupling} format={(v) => `${v} meV`} />
        <Slider label={tr(lang, 'Temperature', 'Temperatura')} value={temperature} min={150} max={450} step={10} onChange={setTemperature} format={(v) => `${v} K`} />
        <Slider label={tr(lang, 'Driving force ΔG', 'Fuerza impulsora ΔG')} value={dG} min={-2.4} max={0} step={0.05} onChange={setDG} format={(v) => `${v.toFixed(2)} eV`} />
      </div>
      <LinePlot
        series={[{ name: 'k', points: curve }]}
        logY
        yDomain={[1e-2, 1e15]}
        markers={[
          { x: -dG, label: `ΔG = ${dG.toFixed(2)} eV` },
          { x: lambda, label: '−ΔG = λ' },
        ]}
        xLabel={tr(lang, '−ΔG (eV)', '−ΔG (eV)')}
        yLabel={tr(lang, 'rate k (1/s)', 'velocidad k (1/s)')}
        label={tr(lang, 'Marcus rate against driving force on a logarithmic axis. It peaks where minus ΔG equals λ.', 'Velocidad de Marcus frente a la fuerza impulsora, en eje logarítmico. Es máxima donde menos ΔG es igual a λ.')}
      />
      <Caption>
        {tr(
          lang,
          `At ΔG = ${dG.toFixed(2)} eV: barrier ${marcusBarrier(lambda, dG).toFixed(3)} eV, rate ${rate.toExponential(2)} s⁻¹. The rate is largest when −ΔG = λ and falls again beyond it (the inverted region). The coupling only scales the whole curve (as H²); λ and T change its shape.`,
          `Con ΔG = ${dG.toFixed(2)} eV: barrera ${marcusBarrier(lambda, dG).toFixed(3)} eV, velocidad ${rate.toExponential(2)} s⁻¹. La velocidad es máxima cuando −ΔG = λ y vuelve a caer más allá (la región invertida). El acoplamiento solo escala toda la curva (como H²); λ y T cambian su forma.`,
        )}
      </Caption>
    </div>
  );
}
