'use client';

import { useCallback, useId, useState } from 'react';
import {
  BOLTZMANN_EV_PER_K,
  arrheniusRate,
  arrheniusSeries,
  rateRatioForBarrierChange,
} from '@research-atlas/domain';
import { formatDuration, formatScientific } from '@/lib/format';
import { PlotlyChart, type ChartTokens } from './plotly-chart';

const T_MIN = 200;
const T_MAX = 1200;
const BARRIER_STEP_EV = 0.06;

type PlotKind = 'rate' | 'arrhenius';

export function ArrheniusWidget() {
  const [barrierEv, setBarrierEv] = useState(0.5);
  const [logPrefactor, setLogPrefactor] = useState(13);
  const [temperatureK, setTemperatureK] = useState(300);
  const [plot, setPlot] = useState<PlotKind>('rate');
  const id = useId();

  const prefactorPerS = 10 ** logPrefactor;
  const rate = arrheniusRate({ prefactorPerS, barrierEv, temperatureK });
  const thermalEnergy = BOLTZMANN_EV_PER_K * temperatureK;
  const ratio = rateRatioForBarrierChange(BARRIER_STEP_EV, temperatureK);

  const build = useCallback(
    (tokens: ChartTokens) => {
      const series = arrheniusSeries({ prefactorPerS, barrierEv }, T_MIN, T_MAX, 120);
      const arrheniusPlot = plot === 'arrhenius';
      const x = (t: number) => (arrheniusPlot ? 1000 / t : t);
      return {
        data: [
          {
            type: 'scatter',
            mode: 'lines',
            x: series.map((point) => x(point.temperatureK)),
            y: series.map((point) => point.rate),
            line: { color: tokens['series-1'], width: 2 },
            hovertemplate: arrheniusPlot
              ? '1000/T = %{x:.2f} K⁻¹<br>k = %{y:.3e} s⁻¹<extra></extra>'
              : 'T = %{x:.0f} K<br>k = %{y:.3e} s⁻¹<extra></extra>',
          },
          {
            type: 'scatter',
            mode: 'markers',
            x: [x(temperatureK)],
            y: [rate],
            marker: { color: tokens['series-1'], size: 11, line: { color: tokens.surface, width: 2 } },
            hovertemplate: `Selected: T = ${temperatureK} K<br>k = %{y:.3e} s⁻¹<extra></extra>`,
          },
        ],
        layout: {
          xaxis: { title: arrheniusPlot ? '1000 / T (K⁻¹)' : 'Temperature (K)' },
          yaxis: { title: 'Rate constant k (s⁻¹), log scale', type: 'log', exponentformat: 'power' },
        },
      };
    },
    [prefactorPerS, barrierEv, temperatureK, rate, plot],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div className="space-y-5">
        <Slider
          id={`${id}-barrier`}
          label="Barrier Ea"
          value={barrierEv}
          min={0}
          max={2}
          step={0.01}
          display={`${barrierEv.toFixed(2)} eV`}
          onChange={setBarrierEv}
        />
        <Slider
          id={`${id}-prefactor`}
          label="Prefactor A"
          value={logPrefactor}
          min={9}
          max={16}
          step={0.1}
          display={`${formatScientific(prefactorPerS)} s⁻¹`}
          onChange={setLogPrefactor}
        />
        <Slider
          id={`${id}-temperature`}
          label="Temperature T"
          value={temperatureK}
          min={T_MIN}
          max={T_MAX}
          step={5}
          display={`${temperatureK} K`}
          onChange={setTemperatureK}
        />
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Assumptions of this calculator</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>One rate-limiting barrier.</li>
            <li>The prefactor does not depend on temperature.</li>
            <li>Classical crossing: no tunnelling and no recrossing correction.</li>
            <li>kB = 8.617333262 × 10⁻⁵ eV/K.</li>
          </ul>
        </details>
      </div>

      <div className="min-w-0">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 2xl:grid-cols-4" aria-live="polite">
          <Result term="Rate constant k" value={`${formatScientific(rate)} s⁻¹`} testId="arrhenius-rate" />
          <Result term="Mean waiting time 1/k" value={formatDuration(1 / rate)} />
          <Result term="Thermal energy kB·T" value={`${thermalEnergy.toFixed(4)} eV`} />
          <Result term="Ea / (kB·T)" value={formatScientific(barrierEv / thermalEnergy)} />
        </dl>
        <p className="mt-3 text-sm text-muted">
          At {temperatureK} K, raising the barrier by {BARRIER_STEP_EV.toFixed(2)} eV divides the rate by{' '}
          {formatScientific(ratio)}.
        </p>

        <div className="mt-4 flex items-center gap-1" role="group" aria-label="Chart type">
          <button type="button" className={`btn ${plot === 'rate' ? 'btn-primary' : ''}`} aria-pressed={plot === 'rate'} onClick={() => setPlot('rate')}>
            Rate against temperature
          </button>
          <button type="button" className={`btn ${plot === 'arrhenius' ? 'btn-primary' : ''}`} aria-pressed={plot === 'arrhenius'} onClick={() => setPlot('arrhenius')}>
            Arrhenius plot
          </button>
        </div>
        <PlotlyChart
          label={
            plot === 'rate'
              ? `Rate constant against temperature from ${T_MIN} to ${T_MAX} kelvin on a logarithmic axis. The selected point is ${formatScientific(rate)} per second at ${temperatureK} kelvin.`
              : `Arrhenius plot: logarithm of the rate constant against 1000 over temperature, a straight line whose slope is set by the barrier of ${barrierEv.toFixed(2)} electronvolts.`
          }
          build={build}
        />
      </div>
    </div>
  );
}

interface SliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

function Slider({ id, label, value, min, max, step, display, onChange }: SliderProps) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <output htmlFor={id} className="text-sm tabular-nums">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="mt-1 w-full accent-[var(--accent)]"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function Result({ term, value, testId }: { term: string; value: string; testId?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{term}</dt>
      <dd className="mt-0.5 text-lg font-medium whitespace-nowrap tabular-nums" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
