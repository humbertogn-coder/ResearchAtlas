/**
 * Rejection-free kinetic Monte Carlo step (Bortz-Kalos-Lebowitz / Gillespie
 * direct method): event selection and time increment.
 *
 * Assumptions (also shown to learners in the widget):
 *  - the system is memoryless within a state (Markov),
 *  - the event list is complete and each rate is constant while in the state,
 *  - u1 is uniform in [0, 1) and u2 is uniform in (0, 1], independent of each other.
 *
 * Rates in 1/s, times in s.
 */

export function assertValidRates(rates: readonly number[]): void {
  if (rates.length === 0) throw new RangeError('at least one event is required');
  if (rates.some((r) => !Number.isFinite(r) || r < 0)) {
    throw new RangeError('rates must be finite and non-negative');
  }
  if (!rates.some((r) => r > 0)) throw new RangeError('at least one rate must be positive');
}

export function totalRate(rates: readonly number[]): number {
  assertValidRates(rates);
  return rates.reduce((sum, r) => sum + r, 0);
}

/** Running sums r1, r1+r2, ... ; the last entry is the total rate. */
export function cumulativeRates(rates: readonly number[]): number[] {
  assertValidRates(rates);
  let running = 0;
  return rates.map((r) => (running += r));
}

/** Probability rᵢ / R of each event. */
export function eventProbabilities(rates: readonly number[]): number[] {
  const total = totalRate(rates);
  return rates.map((r) => r / total);
}

/**
 * Index of the first event whose cumulative rate exceeds u * R.
 * Event i is returned with probability rates[i] / R; zero-rate events never are.
 */
export function selectEvent(rates: readonly number[], u: number): number {
  assertValidRates(rates);
  if (!(u >= 0 && u < 1)) throw new RangeError('u must be in [0, 1)');
  const target = u * totalRate(rates);
  let running = 0;
  let lastPossible = 0;
  for (let i = 0; i < rates.length; i += 1) {
    const rate = rates[i]!;
    if (rate === 0) continue;
    running += rate;
    lastPossible = i;
    if (target < running) return i;
  }
  // Only reachable through floating-point rounding of the running sum.
  return lastPossible;
}

/** Waiting time -ln(u) / R for u uniform in (0, 1]. */
export function timeIncrement(total: number, u: number): number {
  if (!Number.isFinite(total) || total <= 0) throw new RangeError('total rate must be positive and finite');
  if (!(u > 0 && u <= 1)) throw new RangeError('u must be in (0, 1]');
  // `0 - x` rather than `-x` so that u = 1 yields +0, not -0.
  return (0 - Math.log(u)) / total;
}

export type UniformRng = () => number;

/**
 * Small deterministic generator (mulberry32) returning values in [0, 1).
 * Suitable for teaching and reproducible demos, not for production sampling
 * or anything security related.
 */
export function createSeededRng(seed: number): UniformRng {
  if (!Number.isInteger(seed)) throw new RangeError('seed must be an integer');
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface KmcStep {
  /** Index of the selected event. */
  event: number;
  /** Time increment in seconds. */
  dt: number;
  /** Uniform number in [0, 1) used for the selection. */
  u1: number;
  /** Uniform number in (0, 1] used for the time increment. */
  u2: number;
}

export function kmcStep(rates: readonly number[], rng: UniformRng): KmcStep {
  const u1 = rng();
  const u2 = 1 - rng(); // shift [0, 1) to (0, 1] so that ln(u2) is finite
  return { event: selectEvent(rates, u1), dt: timeIncrement(totalRate(rates), u2), u1, u2 };
}

export interface KmcRunSummary {
  steps: number;
  counts: number[];
  elapsed: number;
}

/** Run `steps` independent steps from the same state (rates do not change). */
export function runKmcSteps(rates: readonly number[], rng: UniformRng, steps: number): KmcRunSummary {
  if (!Number.isInteger(steps) || steps < 0 || steps > 1_000_000) {
    throw new RangeError('steps must be an integer between 0 and 1,000,000');
  }
  assertValidRates(rates);
  const counts = rates.map(() => 0);
  let elapsed = 0;
  for (let i = 0; i < steps; i += 1) {
    const step = kmcStep(rates, rng);
    counts[step.event]! += 1;
    elapsed += step.dt;
  }
  return { steps, counts, elapsed };
}
