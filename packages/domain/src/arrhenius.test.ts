import { describe, expect, it } from 'vitest';
import {
  BOLTZMANN_EV_PER_K,
  arrheniusRate,
  arrheniusSeries,
  barrierFromTwoRates,
  rateRatioForBarrierChange,
} from './arrhenius';

describe('arrheniusRate', () => {
  it('returns the prefactor when the barrier is zero', () => {
    expect(arrheniusRate({ prefactorPerS: 2.5e12, barrierEv: 0, temperatureK: 300 })).toBe(2.5e12);
  });

  it('matches the hand-checked value for A = 1e13 1/s, Ea = 0.5 eV, T = 300 K', () => {
    // Ea / (kB T) = 0.5 / (8.617333262e-5 * 300) = 19.3407...; 1e13 * exp(-19.3407) = 3.984e4 1/s
    const rate = arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.5, temperatureK: 300 });
    expect(rate).toBeGreaterThan(3.98e4);
    expect(rate).toBeLessThan(3.99e4);
  });

  it('agrees with the Python lesson example at 350 K and 400 K', () => {
    expect(arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.5, temperatureK: 350 }).toExponential(3)).toBe('6.314e+5');
    expect(arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.5, temperatureK: 400 }).toExponential(3)).toBe('5.015e+6');
  });

  it('increases monotonically with temperature and decreases with barrier', () => {
    const base = { prefactorPerS: 1e13, barrierEv: 0.5, temperatureK: 300 };
    expect(arrheniusRate({ ...base, temperatureK: 310 })).toBeGreaterThan(arrheniusRate(base));
    expect(arrheniusRate({ ...base, barrierEv: 0.55 })).toBeLessThan(arrheniusRate(base));
  });

  it.each([
    { prefactorPerS: 0, barrierEv: 0.5, temperatureK: 300 },
    { prefactorPerS: -1, barrierEv: 0.5, temperatureK: 300 },
    { prefactorPerS: 1e13, barrierEv: -0.1, temperatureK: 300 },
    { prefactorPerS: 1e13, barrierEv: 0.5, temperatureK: 0 },
    { prefactorPerS: Number.NaN, barrierEv: 0.5, temperatureK: 300 },
    { prefactorPerS: 1e13, barrierEv: Number.POSITIVE_INFINITY, temperatureK: 300 },
  ])('rejects invalid input %o', (params) => {
    expect(() => arrheniusRate(params)).toThrow(RangeError);
  });
});

describe('rateRatioForBarrierChange', () => {
  it('gives a factor of ten for kB*T*ln(10), about 0.0595 eV at 300 K', () => {
    const delta = BOLTZMANN_EV_PER_K * 300 * Math.LN10;
    expect(delta).toBeCloseTo(0.0595, 4);
    expect(rateRatioForBarrierChange(delta, 300)).toBeCloseTo(10, 9);
  });

  it('is consistent with arrheniusRate', () => {
    const low = arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.4, temperatureK: 450 });
    const high = arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.47, temperatureK: 450 });
    expect(low / high).toBeCloseTo(rateRatioForBarrierChange(0.07, 450), 9);
  });
});

describe('barrierFromTwoRates', () => {
  it('recovers the barrier used to generate two rates', () => {
    const k1 = arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.42, temperatureK: 300 });
    const k2 = arrheniusRate({ prefactorPerS: 1e13, barrierEv: 0.42, temperatureK: 400 });
    expect(barrierFromTwoRates(k1, 300, k2, 400)).toBeCloseTo(0.42, 12);
  });

  it('rejects equal temperatures and non-positive values', () => {
    expect(() => barrierFromTwoRates(1, 300, 2, 300)).toThrow(RangeError);
    expect(() => barrierFromTwoRates(0, 300, 2, 400)).toThrow(RangeError);
  });
});

describe('arrheniusSeries', () => {
  it('includes both ends of the temperature range', () => {
    const series = arrheniusSeries({ prefactorPerS: 1e13, barrierEv: 0.5 }, 250, 600, 8);
    expect(series).toHaveLength(8);
    expect(series[0]?.temperatureK).toBe(250);
    expect(series[7]?.temperatureK).toBe(600);
  });

  it('is linear in an Arrhenius plot (ln k against 1/T)', () => {
    const series = arrheniusSeries({ prefactorPerS: 1e13, barrierEv: 0.5 }, 250, 600, 5);
    const slopes = series.slice(1).map((point, i) => {
      const prev = series[i]!;
      return (Math.log(point.rate) - Math.log(prev.rate)) / (1 / point.temperatureK - 1 / prev.temperatureK);
    });
    for (const slope of slopes) expect(slope * -BOLTZMANN_EV_PER_K).toBeCloseTo(0.5, 9);
  });

  it('rejects invalid grids', () => {
    expect(() => arrheniusSeries({ prefactorPerS: 1e13, barrierEv: 0.5 }, 300, 300, 5)).toThrow(RangeError);
    expect(() => arrheniusSeries({ prefactorPerS: 1e13, barrierEv: 0.5 }, 300, 400, 1)).toThrow(RangeError);
  });
});
