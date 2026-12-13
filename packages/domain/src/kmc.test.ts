import { describe, expect, it } from 'vitest';
import {
  createSeededRng,
  cumulativeRates,
  eventProbabilities,
  kmcStep,
  runKmcSteps,
  selectEvent,
  timeIncrement,
  totalRate,
} from './kmc';

const RATES = [3, 1, 6];

describe('rate bookkeeping', () => {
  it('computes total, cumulative sums and probabilities', () => {
    expect(totalRate(RATES)).toBe(10);
    expect(cumulativeRates(RATES)).toEqual([3, 4, 10]);
    expect(eventProbabilities(RATES)).toEqual([0.3, 0.1, 0.6]);
  });

  it.each([[[]], [[0, 0]], [[1, -1]], [[1, Number.NaN]], [[Number.POSITIVE_INFINITY]]])(
    'rejects invalid rates %o',
    (rates) => {
      expect(() => totalRate(rates)).toThrow(RangeError);
    },
  );
});

describe('selectEvent', () => {
  it('reproduces the worked example of the lesson (u = 0.35 selects event 1)', () => {
    expect(selectEvent(RATES, 0.35)).toBe(1);
  });

  it('assigns interval boundaries to the next event', () => {
    expect(selectEvent(RATES, 0)).toBe(0);
    expect(selectEvent(RATES, 0.2999)).toBe(0);
    expect(selectEvent(RATES, 0.3)).toBe(1);
    expect(selectEvent(RATES, 0.4)).toBe(2);
    expect(selectEvent(RATES, 1 - Number.EPSILON)).toBe(2);
  });

  it('never selects an event with zero rate', () => {
    const rates = [0, 2, 0, 2, 0];
    const rng = createSeededRng(7);
    const chosen = new Set<number>();
    for (let i = 0; i < 5000; i += 1) chosen.add(selectEvent(rates, rng()));
    expect([...chosen].sort()).toEqual([1, 3]);
    expect(selectEvent(rates, 0)).toBe(1);
    expect(selectEvent(rates, 1 - Number.EPSILON)).toBe(3);
  });

  it('rejects u outside [0, 1)', () => {
    expect(() => selectEvent(RATES, 1)).toThrow(RangeError);
    expect(() => selectEvent(RATES, -0.01)).toThrow(RangeError);
    expect(() => selectEvent(RATES, Number.NaN)).toThrow(RangeError);
  });

  it('selects each event with frequency rate / total (within 5 standard errors)', () => {
    const n = 200_000;
    const { counts } = runKmcSteps(RATES, createSeededRng(12345), n);
    eventProbabilities(RATES).forEach((p, i) => {
      const sigma = Math.sqrt((p * (1 - p)) / n);
      expect(Math.abs(counts[i]! / n - p)).toBeLessThan(5 * sigma);
    });
  });
});

describe('timeIncrement', () => {
  it('reproduces the worked example of the lesson (u = 0.5, R = 10)', () => {
    expect(timeIncrement(10, 0.5)).toBeCloseTo(Math.LN2 / 10, 15);
    expect(timeIncrement(10, 0.5)).toBeCloseTo(0.0693, 4);
  });

  it('returns zero for u = 1 and rejects u = 0', () => {
    expect(timeIncrement(10, 1)).toBe(0);
    expect(() => timeIncrement(10, 0)).toThrow(RangeError);
    expect(() => timeIncrement(0, 0.5)).toThrow(RangeError);
  });

  it('has mean 1 / R (within 5 standard errors)', () => {
    const n = 200_000;
    const { elapsed } = runKmcSteps(RATES, createSeededRng(99), n);
    expect(Math.abs(elapsed / n - 0.1)).toBeLessThan((5 * 0.1) / Math.sqrt(n));
  });
});

describe('createSeededRng', () => {
  it('is reproducible for a given seed and stays inside [0, 1)', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    for (let i = 0; i < 1000; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('gives different streams for different seeds', () => {
    expect(createSeededRng(1)()).not.toBe(createSeededRng(2)());
  });
});

describe('kmcStep', () => {
  it('reports the random numbers it used, with u2 in (0, 1]', () => {
    const rng = createSeededRng(3);
    for (let i = 0; i < 1000; i += 1) {
      const step = kmcStep(RATES, rng);
      expect(step.u2).toBeGreaterThan(0);
      expect(step.u2).toBeLessThanOrEqual(1);
      expect(step.event).toBe(selectEvent(RATES, step.u1));
      expect(step.dt).toBe(timeIncrement(10, step.u2));
    }
  });
});
