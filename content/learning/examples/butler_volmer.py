"""Current density from the Butler-Volmer equation.

Educational example for the ResearchAtlas lesson "Electrode kinetics: the
Butler-Volmer equation". Standard library only. Current densities in A/m^2,
overpotential in volts, temperature in kelvin. One-electron transfer.
"""

import math

GAS_CONSTANT = 8.314462618  # J / (mol K)
FARADAY = 96485.33212  # C / mol


def butler_volmer(exchange_current: float, overpotential_v: float, alpha_anodic: float = 0.5, temperature_k: float = 298.15) -> float:
    """j = j0 * [exp(alpha_a f eta) - exp(-(1 - alpha_a) f eta)], with f = F / (R T)."""
    if exchange_current <= 0:
        raise ValueError("the exchange current density must be positive")
    if not 0.0 < alpha_anodic < 1.0:
        raise ValueError("the transfer coefficient must be between 0 and 1")
    if temperature_k <= 0:
        raise ValueError("temperature must be positive (kelvin)")
    f = FARADAY / (GAS_CONSTANT * temperature_k)
    return exchange_current * (math.exp(alpha_anodic * f * overpotential_v) - math.exp(-(1.0 - alpha_anodic) * f * overpotential_v))


def linear_approximation(exchange_current: float, overpotential_v: float, temperature_k: float = 298.15) -> float:
    """Small-overpotential limit: j = j0 * F * eta / (R T)."""
    return exchange_current * FARADAY * overpotential_v / (GAS_CONSTANT * temperature_k)


def tafel_slope_mv_per_decade(alpha: float, temperature_k: float = 298.15) -> float:
    """Overpotential needed to multiply the current by ten in the Tafel regime."""
    if not 0.0 < alpha < 1.0:
        raise ValueError("the transfer coefficient must be between 0 and 1")
    return math.log(10) * GAS_CONSTANT * temperature_k / (alpha * FARADAY) * 1000.0


if __name__ == "__main__":
    j0 = 10.0  # A/m^2, illustrative
    print(f"Tafel slope for alpha = 0.5: {tafel_slope_mv_per_decade(0.5):.1f} mV per decade")
    for eta_mv in (5, 25, 100, 200):
        eta = eta_mv / 1000
        print(f"eta = {eta_mv:4d} mV   j = {butler_volmer(j0, eta):10.2f} A/m^2   linear estimate = {linear_approximation(j0, eta):8.2f}")
