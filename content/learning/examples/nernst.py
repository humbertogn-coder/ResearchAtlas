"""Electrode potential from the Nernst equation.

Educational example for the ResearchAtlas lesson "Electrode potentials and the
Nernst equation". Standard library only. Potentials in volts, temperature in
kelvin. Activities are approximated by concentrations relative to 1 mol/L.
"""

import math

GAS_CONSTANT = 8.314462618  # J / (mol K), exact SI value
FARADAY = 96485.33212  # C / mol


def thermal_voltage(temperature_k: float) -> float:
    """RT/F in volts."""
    if temperature_k <= 0:
        raise ValueError("temperature must be positive (kelvin)")
    return GAS_CONSTANT * temperature_k / FARADAY


def nernst_potential(standard_potential_v: float, electrons: int, reaction_quotient: float, temperature_k: float = 298.15) -> float:
    """E = E0 - (RT / nF) ln Q for the reduction Ox + n e- -> Red, with Q = a_Red / a_Ox."""
    if electrons < 1:
        raise ValueError("the number of electrons must be at least 1")
    if reaction_quotient <= 0:
        raise ValueError("the reaction quotient must be positive")
    return standard_potential_v - thermal_voltage(temperature_k) / electrons * math.log(reaction_quotient)


if __name__ == "__main__":
    print(f"RT/F at 298.15 K = {thermal_voltage(298.15) * 1000:.2f} mV")
    print(f"slope per decade, n = 1: {thermal_voltage(298.15) * math.log(10) * 1000:.1f} mV")
    # Metal deposition M+ + e- -> M with a_M = 1, so Q = 1 / a_M+.
    standard = 0.0  # measured against the same couple at unit activity
    for concentration in (1.0, 0.1, 0.01):
        shift = nernst_potential(standard, 1, 1.0 / concentration)
        print(f"ion concentration {concentration:5.2f} mol/L -> E - E0 = {shift * 1000:+7.1f} mV")
