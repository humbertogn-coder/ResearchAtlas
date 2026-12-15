"""Sand's time and the limiting current for metal deposition from a binary electrolyte.

Educational example for the ResearchAtlas lesson "When lithium deposition turns uneven:
Sand's time". Standard library only. Concentrations in mol/L, diffusion coefficients in
m^2/s, current densities in mA/cm^2, distances in micrometers, times in seconds. The
electrolyte parameters in the demo are illustrative, not measured values.
"""

import math

FARADAY = 96485.33212  # C / mol
LITHIUM_UM_PER_MAH_CM2 = 4.85  # thickness of dense Li metal holding 1 mAh/cm^2 (0.534 g/cm^3, 3860 mAh/g)


def sands_time(concentration_m: float, diffusivity: float, current_ma_cm2: float, cation_transference: float, charge: int = 1) -> float:
    """t_Sand = pi D (z c0 F)^2 / (4 (J t_a)^2), with t_a = 1 - t+ (semi-infinite diffusion)."""
    if concentration_m <= 0 or diffusivity <= 0 or current_ma_cm2 <= 0:
        raise ValueError("concentration, diffusivity and current must be positive")
    if not 0 <= cation_transference < 1:
        raise ValueError("the cation transference number must be in [0, 1)")
    c0 = concentration_m * 1000.0  # mol/m^3
    current = current_ma_cm2 * 10.0  # A/m^2
    anion_transference = 1 - cation_transference
    return math.pi * diffusivity * (charge * c0 * FARADAY) ** 2 / (4 * (current * anion_transference) ** 2)


def limiting_current(concentration_m: float, diffusivity: float, distance_um: float, cation_transference: float, charge: int = 1) -> float:
    """J_lim = 2 z c0 F D / (t_a L) for a cell with electrodes a distance L apart, in mA/cm^2."""
    if distance_um <= 0:
        raise ValueError("the electrode distance must be positive")
    c0 = concentration_m * 1000.0
    value = 2 * charge * c0 * FARADAY * diffusivity / ((1 - cation_transference) * distance_um * 1e-6)
    return value / 10.0


def diffusion_length_um(diffusivity: float, seconds: float) -> float:
    """sqrt(D t), the distance over which the concentration has changed after time t."""
    return math.sqrt(diffusivity * seconds) * 1e6


def capacity_mah_cm2(current_ma_cm2: float, seconds: float) -> float:
    """Charge passed per area, in mAh/cm^2."""
    return current_ma_cm2 * seconds / 3600.0


if __name__ == "__main__":
    conc, diff, t_plus, gap = 1.0, 3.0e-10, 0.35, 1000.0  # illustrative carbonate electrolyte, 1 mm gap
    j_lim = limiting_current(conc, diff, gap, t_plus)
    print(f"limiting current for a {gap:.0f} um gap: {j_lim:.1f} mA/cm2")
    for j in (1.0, 3.0, 10.0, 30.0):
        if j < j_lim:
            print(f"J = {j:4.1f} mA/cm2: below the limiting current, the surface never runs out of Li+")
            continue
        t = sands_time(conc, diff, j, t_plus)
        q = capacity_mah_cm2(j, t)
        print(f"J = {j:4.1f} mA/cm2: Sand's time {t:6.0f} s, {q:.2f} mAh/cm2 (~{q * LITHIUM_UM_PER_MAH_CM2:.1f} um of Li), "
              f"diffusion length {diffusion_length_um(diff, t):.0f} um")
