"""Arrhenius rate constant for a thermally activated process.

Educational example for the ResearchAtlas lesson "Arrhenius rates".
Standard library only. Units: prefactor in 1/s, barrier in eV, temperature in K.
"""

import math

# Boltzmann constant in eV/K: k / e from the exact 2019 SI values, rounded to 10 digits.
BOLTZMANN_EV_PER_K = 8.617333262e-5


def arrhenius_rate(prefactor_per_s: float, barrier_ev: float, temperature_k: float) -> float:
    """Return k = A * exp(-Ea / (kB * T)) in 1/s.

    Assumes a temperature-independent prefactor and a single barrier.
    """
    if prefactor_per_s <= 0:
        raise ValueError("prefactor must be positive")
    if barrier_ev < 0:
        raise ValueError("barrier must be non-negative")
    if temperature_k <= 0:
        raise ValueError("temperature must be positive (kelvin)")
    return prefactor_per_s * math.exp(-barrier_ev / (BOLTZMANN_EV_PER_K * temperature_k))


def barrier_from_two_rates(k1: float, t1: float, k2: float, t2: float) -> float:
    """Estimate Ea (eV) from rates measured at two temperatures.

    Uses ln(k2 / k1) = -(Ea / kB) * (1/T2 - 1/T1).
    """
    if min(k1, k2) <= 0 or min(t1, t2) <= 0:
        raise ValueError("rates and temperatures must be positive")
    if t1 == t2:
        raise ValueError("the two temperatures must differ")
    return -BOLTZMANN_EV_PER_K * math.log(k2 / k1) / (1.0 / t2 - 1.0 / t1)


if __name__ == "__main__":
    prefactor = 1.0e13  # 1/s, a typical attempt frequency for an atomic hop
    barrier = 0.50  # eV
    for temperature in (300.0, 350.0, 400.0):
        rate = arrhenius_rate(prefactor, barrier, temperature)
        print(f"T = {temperature:5.1f} K   k = {rate:.3e} 1/s")
