/**
 * Arrhenius rate constant, k = A * exp(-Ea / (kB * T)).
 *
 * Assumptions (also shown to learners in the widget):
 *  - a single rate-limiting barrier,
 *  - a temperature-independent prefactor,
 *  - classical barrier crossing (no tunnelling or recrossing corrections).
 *
 * Units: prefactor in 1/s, barrier in eV, temperature in K.
 */

/** Boltzmann constant in eV/K: k / e from the exact 2019 SI values, rounded to 10 digits. */
export const BOLTZMANN_EV_PER_K = 8.617333262e-5;

export interface ArrheniusParams {
  prefactorPerS: number;
  barrierEv: number;
  temperatureK: number;
}

export function arrheniusRate({ prefactorPerS, barrierEv, temperatureK }: ArrheniusParams): number {
  if (!Number.isFinite(prefactorPerS) || prefactorPerS <= 0) {
    throw new RangeError('prefactor must be a positive, finite number');
  }
  if (!Number.isFinite(barrierEv) || barrierEv < 0) {
    throw new RangeError('barrier must be a non-negative, finite number');
  }
  if (!Number.isFinite(temperatureK) || temperatureK <= 0) {
    throw new RangeError('temperature must be a positive, finite number (kelvin)');
  }
  return prefactorPerS * Math.exp(-barrierEv / (BOLTZMANN_EV_PER_K * temperatureK));
}

/** Estimate Ea (eV) from two rates: ln(k2/k1) = -(Ea/kB) * (1/T2 - 1/T1). */
export function barrierFromTwoRates(k1: number, t1: number, k2: number, t2: number): number {
  if (!(k1 > 0 && k2 > 0 && t1 > 0 && t2 > 0) || ![k1, k2, t1, t2].every(Number.isFinite)) {
    throw new RangeError('rates and temperatures must be positive, finite numbers');
  }
  if (t1 === t2) throw new RangeError('the two temperatures must differ');
  return (-BOLTZMANN_EV_PER_K * Math.log(k2 / k1)) / (1 / t2 - 1 / t1);
}

/** Factor by which the rate drops when the barrier is raised by deltaEv at a fixed temperature. */
export function rateRatioForBarrierChange(deltaEv: number, temperatureK: number): number {
  if (!Number.isFinite(deltaEv)) throw new RangeError('barrier change must be finite');
  if (!Number.isFinite(temperatureK) || temperatureK <= 0) {
    throw new RangeError('temperature must be a positive, finite number (kelvin)');
  }
  return Math.exp(deltaEv / (BOLTZMANN_EV_PER_K * temperatureK));
}

export interface ArrheniusPoint {
  temperatureK: number;
  rate: number;
}

/** Rates on an evenly spaced temperature grid, both ends included. */
export function arrheniusSeries(
  params: Pick<ArrheniusParams, 'prefactorPerS' | 'barrierEv'>,
  minTemperatureK: number,
  maxTemperatureK: number,
  points: number,
): ArrheniusPoint[] {
  if (!Number.isInteger(points) || points < 2 || points > 2000) {
    throw new RangeError('points must be an integer between 2 and 2000');
  }
  if (!(minTemperatureK > 0) || !(maxTemperatureK > minTemperatureK)) {
    throw new RangeError('temperature range must satisfy 0 < min < max');
  }
  const step = (maxTemperatureK - minTemperatureK) / (points - 1);
  return Array.from({ length: points }, (_, i) => {
    const temperatureK = i === points - 1 ? maxTemperatureK : minTemperatureK + i * step;
    return { temperatureK, rate: arrheniusRate({ ...params, temperatureK }) };
  });
}
