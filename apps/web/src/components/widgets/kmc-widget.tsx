'use client';

import { useCallback, useId, useRef, useState } from 'react';
import {
  createSeededRng,
  cumulativeRates,
  eventProbabilities,
  kmcStep,
  type KmcStep,
  type UniformRng,
} from '@research-atlas/domain';
import { formatDuration, formatScientific } from '@/lib/format';
import { PlotlyChart, type ChartTokens } from './plotly-chart';

const DEFAULT_RATES = ['3', '1', '6'];
const DEFAULT_SEED = 2024;
const MAX_EVENTS = 6;
const MAX_TOTAL_STEPS = 1_000_000;

interface RunState {
  steps: number;
  counts: number[];
  elapsed: number;
  last: KmcStep | null;
}

const emptyRun = (events: number): RunState => ({ steps: 0, counts: Array.from({ length: events }, () => 0), elapsed: 0, last: null });

function parseRates(inputs: string[]): { rates: number[]; error: string | null } {
  const rates = inputs.map((value) => (value.trim() === '' ? Number.NaN : Number(value)));
  if (rates.some((rate) => !Number.isFinite(rate) || rate < 0)) {
    return { rates, error: 'Every rate must be a number that is zero or larger.' };
  }
  if (!rates.some((rate) => rate > 0)) return { rates, error: 'At least one rate must be larger than zero.' };
  return { rates, error: null };
}

export function KmcWidget() {
  const [inputs, setInputs] = useState(DEFAULT_RATES);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [run, setRun] = useState<RunState>(() => emptyRun(DEFAULT_RATES.length));
  const rngRef = useRef<UniformRng | null>(null);
  const id = useId();

  const { rates, error } = parseRates(inputs);
  const valid = error === null;
  const total = valid ? rates.reduce((sum, rate) => sum + rate, 0) : 0;
  const probabilities = valid ? eventProbabilities(rates) : rates.map(() => 0);
  const cumulative = valid ? cumulativeRates(rates) : [];

  // Changing the rates or the seed starts a new experiment from the same seed,
  // so every sequence shown here can be reproduced.
  function restart(nextInputs: string[], nextSeed: number) {
    rngRef.current = null;
    setInputs(nextInputs);
    setSeed(nextSeed);
    setRun(emptyRun(nextInputs.length));
  }

  function advance(steps: number) {
    if (!valid) return;
    rngRef.current ??= createSeededRng(seed);
    const rng = rngRef.current;
    const allowed = Math.min(steps, MAX_TOTAL_STEPS - run.steps);
    const counts = [...run.counts];
    let elapsed = run.elapsed;
    let last = run.last;
    for (let i = 0; i < allowed; i += 1) {
      last = kmcStep(rates, rng);
      counts[last.event]! += 1;
      elapsed += last.dt;
    }
    setRun({ steps: run.steps + allowed, counts, elapsed, last });
  }

  const build = useCallback(
    (tokens: ChartTokens) => {
      const labels = probabilities.map((_, index) => `Event ${index}`);
      return {
        data: [
          {
            type: 'bar',
            name: 'Expected rᵢ / R',
            x: labels,
            y: probabilities,
            marker: { color: tokens['series-1'], cornerradius: 4, line: { color: tokens.surface, width: 2 } },
            hovertemplate: '%{x}<br>expected %{y:.4f}<extra></extra>',
          },
          {
            type: 'bar',
            name: `Observed after ${run.steps.toLocaleString('en-US')} steps`,
            x: labels,
            y: run.counts.map((count) => (run.steps ? count / run.steps : 0)),
            marker: { color: tokens['series-2'], cornerradius: 4, line: { color: tokens.surface, width: 2 } },
            hovertemplate: '%{x}<br>observed %{y:.4f}<extra></extra>',
          },
        ],
        layout: {
          barmode: 'group',
          bargap: 0.35,
          showlegend: true,
          legend: { orientation: 'h', yanchor: 'bottom', y: 1.04, x: 0, font: { color: tokens.ink } },
          margin: { l: 56, r: 16, t: 64, b: 40 },
          xaxis: { showgrid: false },
          yaxis: { title: 'Selection frequency', range: [0, 1], tickformat: '.1f' },
        },
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- probabilities is derived from the inputs string
    [inputs.join('|'), run.steps, run.counts],
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <fieldset>
          <legend className="text-sm font-medium">Event rates (s⁻¹)</legend>
          <ul className="mt-2 space-y-2">
            {inputs.map((value, index) => (
              <li key={index} className="flex items-center gap-2">
                <label htmlFor={`${id}-rate-${index}`} className="w-16 text-sm">
                  Event {index}
                </label>
                <input
                  id={`${id}-rate-${index}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  className="field w-24"
                  value={value}
                  onChange={(event) => restart(inputs.map((v, i) => (i === index ? event.target.value : v)), seed)}
                />
                {inputs.length > 2 ? (
                  <button
                    type="button"
                    className="btn btn-quiet"
                    aria-label={`Remove event ${index}`}
                    onClick={() => restart(inputs.filter((_, i) => i !== index), seed)}
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {inputs.length < MAX_EVENTS ? (
            <button type="button" className="btn mt-2" onClick={() => restart([...inputs, '1'], seed)}>
              Add an event
            </button>
          ) : null}
          <div className="mt-4 flex items-center gap-2">
            <label htmlFor={`${id}-seed`} className="w-16 text-sm">
              Seed
            </label>
            <input
              id={`${id}-seed`}
              type="number"
              step={1}
              className="field w-24"
              value={seed}
              onChange={(event) => restart(inputs, Number.isInteger(Number(event.target.value)) ? Number(event.target.value) : 0)}
            />
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
        </fieldset>

        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => advance(1)}>
              Take one step
            </button>
            <button type="button" className="btn" disabled={!valid} onClick={() => advance(1000)}>
              Run 1,000 steps
            </button>
            <button type="button" className="btn" disabled={run.steps === 0} onClick={() => restart(inputs, seed)}>
              Start over
            </button>
          </div>

          {valid ? (
            <>
              <p className="mt-4 text-sm text-muted">
                The line below has length R = {formatScientific(total)} s⁻¹. Each event owns a segment as long as its
                rate. The marker shows where u₁·R fell in the last step.
              </p>
              <div className="relative mt-2 pt-5" aria-hidden="true">
                <div className="flex h-10 overflow-hidden rounded-md border border-line-strong">
                  {rates.map((rate, index) =>
                    rate > 0 ? (
                      <div
                        key={index}
                        style={{ width: `${(rate / total) * 100}%` }}
                        className={`grid place-items-center overflow-hidden border-r border-line-strong text-xs last:border-r-0 ${
                          run.last?.event === index ? 'bg-accent font-semibold text-on-accent' : 'bg-sunken'
                        }`}
                      >
                        {index}
                      </div>
                    ) : null,
                  )}
                </div>
                {run.last ? (
                  <div className="absolute top-0 -translate-x-1/2 text-xs" style={{ left: `${run.last.u1 * 100}%` }}>
                    ▼
                  </div>
                ) : null}
              </div>

              <div className="mt-4 text-[0.95rem]" role="status" aria-live="polite" data-testid="kmc-last-step">
                {run.last ? (
                  <p>
                    Step {run.steps.toLocaleString('en-US')}: u₁ = {run.last.u1.toFixed(4)}, so u₁·R ={' '}
                    {formatScientific(run.last.u1 * total)} and <strong>event {run.last.event}</strong> is selected. u₂ ={' '}
                    {run.last.u2.toFixed(4)}, so Δt = −ln(u₂)/R = {formatDuration(run.last.dt)}.
                  </p>
                ) : (
                  <p className="text-muted">No step taken yet. Take one step to draw u₁ and u₂.</p>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {valid ? (
        <div className="grid gap-6 2xl:grid-cols-2">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums" data-testid="kmc-table">
              <caption className="pb-2 text-left text-sm text-muted">
                Expected and observed selection frequencies. Simulated time: {formatDuration(run.elapsed)}
                {run.steps > 0
                  ? `; mean time step ${formatDuration(run.elapsed / run.steps)} (expected 1/R = ${formatDuration(1 / total)})`
                  : ''}
                .
              </caption>
              <thead className="border-b border-line-strong text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">Event</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Rate (s⁻¹)</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Cumulative</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Expected</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Times selected</th>
                  <th scope="col" className="py-2 text-right font-medium">Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rates.map((rate, index) => (
                  <tr key={index}>
                    <th scope="row" className="py-2 pr-3 font-normal whitespace-nowrap">Event {index}</th>
                    <td className="py-2 pr-3 text-right">{formatScientific(rate)}</td>
                    <td className="py-2 pr-3 text-right">{formatScientific(cumulative[index] ?? 0)}</td>
                    <td className="py-2 pr-3 text-right">{(probabilities[index] ?? 0).toFixed(3)}</td>
                    <td className="py-2 pr-3 text-right">{(run.counts[index] ?? 0).toLocaleString('en-US')}</td>
                    <td className="py-2 text-right">{run.steps ? ((run.counts[index] ?? 0) / run.steps).toFixed(3) : 'none yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PlotlyChart
            label={`Grouped bar chart comparing the expected selection probability of each event with the frequency observed after ${run.steps} steps. The table beside it has the same numbers.`}
            height={300}
            build={build}
          />
        </div>
      ) : null}

      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Assumptions of this simulation</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>The system stays in one state: the rates do not change after an event, so every step repeats the same draw.</li>
          <li>Events are independent Poisson processes with constant rates.</li>
          <li>u₁ is uniform in [0, 1) and u₂ in (0, 1], from a small seeded generator meant for teaching only.</li>
          <li>The same seed and rates always give the same sequence.</li>
        </ul>
      </details>
    </div>
  );
}
