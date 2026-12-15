"""Marcus electron-transfer rates, and the diffusion coefficient and mobility of hopping charges.

Educational example for the ResearchAtlas lesson "Electron transfer and hopping: Marcus
theory". Standard library only. Energies in eV, distances in nm, rates in 1/s. The
coupling, reorganization energy and hop distance in the demo are illustrative.
"""

import math

HBAR = 6.582119569e-16  # eV s
BOLTZMANN = 8.617333262e-5  # eV / K


def activation_energy(reorganization_ev: float, delta_g_ev: float) -> float:
    """Marcus barrier (dG + lambda)^2 / (4 lambda)."""
    if reorganization_ev <= 0:
        raise ValueError("the reorganization energy must be positive")
    return (delta_g_ev + reorganization_ev) ** 2 / (4 * reorganization_ev)


def marcus_rate(coupling_ev: float, reorganization_ev: float, delta_g_ev: float, temperature_k: float = 298.15) -> float:
    """Nonadiabatic rate k = (2 pi / hbar) |H|^2 (4 pi lambda kT)^(-1/2) exp(-(dG + lambda)^2 / (4 lambda kT))."""
    if temperature_k <= 0:
        raise ValueError("temperature must be positive (kelvin)")
    kt = BOLTZMANN * temperature_k
    prefactor = 2 * math.pi / HBAR * coupling_ev ** 2 / math.sqrt(4 * math.pi * reorganization_ev * kt)
    return prefactor * math.exp(-activation_energy(reorganization_ev, delta_g_ev) / kt)


def hopping_diffusion(rate_per_s: float, hop_nm: float, dimensions: int = 1, neighbors: int = 2) -> float:
    """D = (1 / 2d) * sum_i k r^2 for `neighbors` equivalent hops, in m^2/s."""
    if dimensions not in (1, 2, 3) or neighbors < 1:
        raise ValueError("dimensions must be 1, 2 or 3 and neighbors at least 1")
    return neighbors * rate_per_s * (hop_nm * 1e-9) ** 2 / (2 * dimensions)


def mobility_cm2(diffusivity_m2_s: float, temperature_k: float = 298.15) -> float:
    """Einstein relation mu = D e / kT, in cm^2 / (V s)."""
    return diffusivity_m2_s / (BOLTZMANN * temperature_k) * 1e4


if __name__ == "__main__":
    coupling, lam = 0.01, 0.4  # eV, illustrative
    k = marcus_rate(coupling, lam, 0.0)
    d = hopping_diffusion(k, 0.5)
    print(f"self-exchange (dG = 0): barrier {activation_energy(lam, 0.0):.3f} eV, k = {k:.2e} 1/s")
    print(f"hopping 0.5 nm in 1D: D = {d:.2e} m2/s, mobility = {mobility_cm2(d):.1e} cm2/(V s)")
    print("driving force and rate (lambda = 0.4 eV):")
    for dg in (0.0, -0.2, -0.4, -0.6, -0.8):
        print(f"  dG = {dg:+.1f} eV -> k = {marcus_rate(coupling, lam, dg):.2e} 1/s")
