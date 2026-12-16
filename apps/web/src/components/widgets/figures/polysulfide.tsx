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

/** Capacity per gram of sulfur when all of it is Li2Sx: 2/x electrons per S atom (mAh/g). */
export const capacityAt = (x: number) => ((2 / x) * 96485.33212) / (3.6 * 32.06);

/** Illustrative discharge curve: an upper plateau to 25 % of full capacity, a lower one to the end, then a drop. */
export function dischargeVoltage(fraction: number): number {
  if (fraction < 0.25) return 2.4 - 0.12 * (fraction / 0.25);
  if (fraction < 0.3) return 2.28 - 0.22 * ((fraction - 0.25) / 0.05);
  if (fraction < 0.93) return 2.06 + 0.03 * Math.sin(((fraction - 0.3) / 0.63) * Math.PI) - 0.04 * ((fraction - 0.3) / 0.63);
  return 2.02 - 0.4 * ((fraction - 0.93) / 0.07) ** 1.5;
}

const LADDER = [
  { x: 8, label: 'S₈', at: 0 },
  { x: 8, label: 'Li₂S₈', at: capacityAt(8) / capacityAt(1) },
  { x: 6, label: 'Li₂S₆', at: capacityAt(6) / capacityAt(1) },
  { x: 4, label: 'Li₂S₄', at: capacityAt(4) / capacityAt(1) },
  { x: 2, label: 'Li₂S₂', at: capacityAt(2) / capacityAt(1) },
  { x: 1, label: 'Li₂S', at: 1 },
];

export function PolysulfideFigure({ lang, variant }: FigureProps) {
  return variant === 'lab' ? <PolysulfideLab lang={lang} /> : <PolysulfideConcept lang={lang} />;
}

// ---------------------------------------------------------------------------
// Concept: a discharge in one picture. Sulfur in the cathode turns into
// dissolved long chains, then into solid Li2S; with the shuttle on, some
// dissolved chains reach the anode and their sulfur is lost.
// ---------------------------------------------------------------------------

const W = 640;
const H = 340;
const CATHODE = 170;
const SEPARATOR = 430;

interface Chain {
  id: number;
  x: number;
  y: number;
  length: number;
  vx: number;
  vy: number;
  lost: boolean;
  flash: number;
}

function createWorld() {
  return { rand: seeded(5), progress: 0, chains: [] as Chain[], deposits: [] as { x: number; y: number }[], lost: 0, nextId: 1, hold: 0, curve: [] as [number, number][] };
}
type World = ReturnType<typeof createWorld>;
const snapshot = (w: World) => ({
  progress: w.progress,
  chains: w.chains.map((c) => ({ ...c })),
  deposits: w.deposits.slice(),
  lost: w.lost,
  curve: w.curve.slice(),
});

function stage(progress: number) {
  let index = 0;
  for (let i = 0; i < LADDER.length; i += 1) if (progress >= LADDER[i]!.at - 1e-9) index = i;
  return index;
}

function PolysulfideConcept({ lang }: { lang: FigureProps['lang'] }) {
  const [playing, setPlaying] = usePlaying();
  const [shuttle, setShuttle] = useState(true);
  const sim = useSimulation(createWorld, snapshot);
  const sceneRef = useRef<SVGSVGElement>(null);

  useAnimationClock(
    playing,
    (dt) => {
      const w = sim.get();
      const lostShare = Math.min(0.5, w.lost / 60);
      // The cell stops early when sulfur has been lost to the anode.
      const end = 1 - lostShare;
      if (w.progress < end) w.progress = Math.min(end, w.progress + dt * 0.06);
      else {
        w.hold += dt;
        if (w.hold > 4) Object.assign(w, createWorld());
      }
      const soluble = w.progress > 0.04 && w.progress < 0.45;
      const wanted = soluble ? Math.round(22 * Math.min(1, w.progress / 0.2) * Math.max(0, 1 - Math.max(0, w.progress - 0.25) / 0.2)) : 0;
      while (w.chains.filter((c) => !c.lost).length < wanted) {
        w.chains.push({ id: w.nextId++, x: CATHODE + 10 + w.rand() * 60, y: 50 + w.rand() * 150, length: 8, vx: 0, vy: 0, lost: false, flash: 0 });
      }
      const active = w.chains.filter((c) => !c.lost);
      if (active.length > wanted) {
        // Excess chains are reduced to solid Li2S on the cathode.
        const removed = active.slice(0, active.length - wanted);
        for (const c of removed) {
          c.lost = true;
          c.flash = -1;
          w.deposits.push({ x: 20 + w.rand() * (CATHODE - 40), y: 50 + w.rand() * 160 });
        }
      }
      const targetLength = LADDER[stage(w.progress)]!.x;
      for (const c of w.chains) {
        if (c.flash !== 0) {
          c.flash = c.flash > 0 ? c.flash - dt * 1.5 : 0;
          continue;
        }
        c.length += (Math.max(4, targetLength) - c.length) * dt;
        c.vx += (w.rand() - 0.5) * 70 * dt + (shuttle ? 9 * dt : 0);
        c.vy += (w.rand() - 0.5) * 70 * dt;
        c.vx *= 0.97;
        c.vy *= 0.97;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.x < CATHODE + 5) c.vx = Math.abs(c.vx);
        if (!shuttle && c.x > SEPARATOR - 20) c.vx = -Math.abs(c.vx);
        if (c.y < 45 || c.y > 215) c.vy = -c.vy;
        if (shuttle && c.x > W - 70) {
          c.lost = true;
          c.flash = 1;
          w.lost += 1;
        }
      }
      w.chains = w.chains.filter((c) => !c.lost || c.flash > 0);
      w.deposits = w.deposits.slice(-90);
      if (!w.curve.length || w.progress - w.curve.at(-1)![0] > 0.004) w.curve.push([w.progress, dischargeVoltage(w.progress)]);
      sim.publish();
    },
    sceneRef,
  );

  const s = sim.state;
  const current = stage(s.progress);
  const plotX = (p: number) => 60 + p * 520;
  const plotY = (v: number) => 330 - ((v - 1.6) / 0.9) * 80;

  return (
    <div>
      <Scene
        width={W}
        height={H}
        sceneRef={sceneRef}
        label={tr(
          lang,
          `Discharge ${(s.progress * 100).toFixed(0)} % complete, sulfur now mostly as ${LADDER[current]!.label}. ${s.lost} chains lost to the anode.`,
          `Descarga ${(s.progress * 100).toFixed(0)} % completa; el azufre está sobre todo como ${LADDER[current]!.label}. ${s.lost} cadenas perdidas en el ánodo.`,
        )}
      >
        {/* Ladder */}
        {LADDER.map((rung, index) => (
          <g key={rung.label} transform={`translate(${40 + index * 100} 22)`}>
            <rect x="-34" y="-14" width="68" height="22" rx="11" fill={index === current ? 'var(--accent)' : 'var(--surface)'} stroke="var(--line-strong)" />
            <text y="2" textAnchor="middle" fontSize="12" fontWeight={index === current ? 700 : 400} fill={index === current ? 'var(--on-accent)' : 'var(--ink)'}>
              {rung.label}
            </text>
            {index < LADDER.length - 1 ? <text x="50" y="2" textAnchor="middle" fill="var(--ink-muted)">→</text> : null}
          </g>
        ))}
        {/* Cell */}
        <rect x="10" y="40" width={CATHODE - 10} height="180" fill="var(--surface)" stroke="var(--line)" />
        <text x={(10 + CATHODE) / 2} y="234" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'sulfur cathode', 'cátodo de azufre')}
        </text>
        {Array.from({ length: 24 }, (_, i) => (
          <circle key={i} cx={24 + (i % 6) * 26} cy={58 + Math.floor(i / 6) * 42} r="9" fill="var(--ink-muted)" opacity="0.35" />
        ))}
        {s.progress < 0.1
          ? Array.from({ length: 12 }, (_, i) => (
              <circle key={`s${i}`} cx={36 + (i % 4) * 34} cy={76 + Math.floor(i / 4) * 46} r={6 * (1 - s.progress / 0.1)} fill={ATOM.S} />
            ))
          : null}
        {s.deposits.map((d, i) => (
          <rect key={i} x={d.x} y={d.y} width="7" height="7" fill={ATOM.S} stroke={ATOM.Li} strokeWidth="1.5" />
        ))}
        <line x1={SEPARATOR} x2={SEPARATOR} y1="40" y2="220" stroke="var(--ink-muted)" strokeDasharray="5 4" />
        <text x={SEPARATOR} y="234" textAnchor="middle" fontSize="11" fill="var(--ink-muted)">
          {tr(lang, 'separator', 'separador')}
        </text>
        <rect x={W - 60} y="40" width="50" height="180" fill={ATOM.Li} opacity="0.75" />
        <text x={W - 35} y="234" textAnchor="middle" fontSize="11" fill="var(--ink)">
          {tr(lang, 'Li anode', 'ánodo de Li')}
        </text>
        {s.chains.map((c) => (
          <g key={c.id} transform={`translate(${c.x} ${c.y})`} opacity={c.flash > 0 ? c.flash : 1}>
            {c.flash > 0 ? <circle r={18 * c.flash + 4} fill="var(--danger)" opacity="0.3" /> : null}
            {Array.from({ length: Math.round(c.length) }, (_, i) => (
              <circle key={i} cx={(i - c.length / 2) * 5} cy={Math.sin(i) * 2} r="3" fill={ATOM.S} />
            ))}
            <circle cx={-c.length * 2.5 - 5} r="3" fill={ATOM.Li} />
            <circle cx={c.length * 2.5 + 3} r="3" fill={ATOM.Li} />
          </g>
        ))}
        {/* Voltage curve */}
        <line x1={plotX(0)} x2={plotX(1)} y1={plotY(1.6)} y2={plotY(1.6)} stroke="var(--line-strong)" />
        <line x1={plotX(0)} x2={plotX(0)} y1={plotY(2.5)} y2={plotY(1.6)} stroke="var(--line-strong)" />
        {[1.8, 2.1, 2.4].map((v) => (
          <text key={v} x={plotX(0) - 6} y={plotY(v)} dy="0.32em" textAnchor="end" fontSize="10" fill="var(--ink-muted)">
            {v.toFixed(1)} V
          </text>
        ))}
        <text x={plotX(1)} y={plotY(1.6) - 4} textAnchor="end" fontSize="10" fill="var(--ink-muted)">
          {tr(lang, 'capacity →', 'capacidad →')}
        </text>
        <polyline points={s.curve.map(([p, v]) => `${plotX(p)},${plotY(v)}`).join(' ')} fill="none" stroke="var(--series-1)" strokeWidth="2" />
      </Scene>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <PlayControls lang={lang} playing={playing} onToggle={() => setPlaying(!playing)} onRestart={sim.reset}>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={shuttle} onChange={(event) => setShuttle(event.target.checked)} />
            {tr(lang, 'Polysulfides can reach the anode (shuttle)', 'Los polisulfuros pueden llegar al ánodo (lanzadera)')}
          </label>
        </PlayControls>
        <p className="text-sm">
          {tr(lang, 'Capacity delivered', 'Capacidad entregada')}:{' '}
          <span className="font-mono">{Math.round(s.progress * capacityAt(1))} mAh/g</span>
        </p>
      </div>
      <Caption>
        {tr(
          lang,
          'Yellow chains are dissolved polysulfides; yellow squares outlined in purple are solid Li₂S on the cathode. The upper voltage plateau makes the soluble chains, the lower one turns them into solid. With the shuttle on, chains that reach the anode are reduced there and their sulfur no longer counts, so the discharge ends early. The voltage curve is illustrative.',
          'Las cadenas amarillas son polisulfuros disueltos; los cuadros amarillos con borde morado son Li₂S sólido en el cátodo. La meseta de voltaje superior produce las cadenas solubles y la inferior las convierte en sólido. Con la lanzadera activada, las cadenas que llegan al ánodo se reducen ahí y su azufre ya no cuenta, así que la descarga termina antes. La curva de voltaje es ilustrativa.',
        )}
      </Caption>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lab: the capacity ladder on the discharge curve, and capacity fade from a
// fixed loss of sulfur per cycle.
// ---------------------------------------------------------------------------

function PolysulfideLab({ lang }: { lang: FigureProps['lang'] }) {
  const [loss, setLoss] = useState(0.3);
  const [loading, setLoading] = useState(70);
  const full = capacityAt(1);
  const curve = useMemo(() => Array.from({ length: 201 }, (_, i) => [(i / 200) * full, dischargeVoltage(i / 200)] as [number, number]), [full]);
  const fade = useMemo(
    () => [
      { name: tr(lang, 'capacity per g of sulfur', 'capacidad por g de azufre'), points: Array.from({ length: 101 }, (_, i) => [i * 5, full * (1 - loss / 100) ** (i * 5)] as [number, number]) },
      {
        name: tr(lang, `per g of electrode (${loading} % S)`, `por g de electrodo (${loading} % S)`),
        color: 2 as const,
        dashed: true,
        points: Array.from({ length: 101 }, (_, i) => [i * 5, (full * loading) / 100 * (1 - loss / 100) ** (i * 5)] as [number, number]),
      },
    ],
    [loss, loading, full, lang],
  );
  const after = (n: number) => (1 - loss / 100) ** n;
  return (
    <div className="space-y-5">
      <LinePlot
        series={[{ name: 'V', points: curve }]}
        xDomain={[0, full]}
        yDomain={[1.6, 2.5]}
        markers={LADDER.slice(1, 5).map((rung) => ({ x: rung.at * full, label: rung.label }))}
        xLabel={tr(lang, 'capacity (mAh per g of sulfur)', 'capacidad (mAh por g de azufre)')}
        yLabel={tr(lang, 'voltage (V vs Li/Li⁺)', 'voltaje (V vs Li/Li⁺)')}
        label={tr(lang, 'Illustrative discharge curve with the capacity at which all sulfur would be each polysulfide.', 'Curva de descarga ilustrativa con la capacidad a la que todo el azufre sería cada polisulfuro.')}
      />
      <div className="flex flex-wrap gap-4">
        <Slider label={tr(lang, 'Sulfur lost per cycle', 'Azufre perdido por ciclo')} value={loss} min={0} max={2} step={0.05} onChange={setLoss} format={(v) => `${v.toFixed(2)} %`} />
        <Slider label={tr(lang, 'Sulfur in the electrode', 'Azufre en el electrodo')} value={loading} min={30} max={90} step={5} onChange={setLoading} format={(v) => `${v} wt%`} />
      </div>
      <LinePlot
        series={fade}
        xLabel={tr(lang, 'cycle', 'ciclo')}
        yLabel={tr(lang, 'capacity (mAh/g)', 'capacidad (mAh/g)')}
        yDomain={[0, full * 1.02]}
        label={tr(lang, 'Capacity against cycle number for a constant fractional loss of sulfur per cycle.', 'Capacidad frente al número de ciclo para una pérdida fraccional constante de azufre por ciclo.')}
      />
      <Caption>
        {tr(
          lang,
          `Full capacity: ${full.toFixed(0)} mAh/g of sulfur. Losing ${loss.toFixed(2)} % of the sulfur each cycle leaves ${(after(100) * 100).toFixed(0)} % after 100 cycles and ${(after(500) * 100).toFixed(0)} % after 500. Small losses per cycle add up: this is why the shuttle matters so much.`,
          `Capacidad completa: ${full.toFixed(0)} mAh/g de azufre. Perder ${loss.toFixed(2)} % del azufre en cada ciclo deja ${(after(100) * 100).toFixed(0)} % después de 100 ciclos y ${(after(500) * 100).toFixed(0)} % después de 500. Las pérdidas pequeñas por ciclo se acumulan: por eso importa tanto la lanzadera.`,
        )}
      </Caption>
    </div>
  );
}
