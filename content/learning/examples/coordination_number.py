"""Coordination numbers from a radial distribution function, and a label for the solvation structure.

Educational example for the ResearchAtlas lesson "Ion solvation: reading the first shell
from g(r)". Standard library only. Distances in angstrom, number densities in 1/angstrom^3.
The g(r) in the demo is synthetic: a Gaussian first peak on top of an ideal-gas background.
"""

import math


def first_minimum(r: list[float], g: list[float]) -> float:
    """Distance of the first minimum of g(r) after its highest peak: the usual cutoff of the first shell."""
    if len(r) != len(g) or len(r) < 3:
        raise ValueError("r and g need the same length, at least 3 points")
    peak = max(range(len(g)), key=g.__getitem__)
    for i in range(peak + 1, len(g) - 1):
        if g[i] <= g[i - 1] and g[i] <= g[i + 1]:
            return r[i]
    raise ValueError("no minimum after the first peak")


def coordination_number(r: list[float], g: list[float], number_density: float, cutoff: float) -> float:
    """n(cutoff) = 4 pi rho * integral_0^cutoff g(r) r^2 dr, by the trapezoidal rule."""
    if number_density <= 0:
        raise ValueError("the number density must be positive")
    total = 0.0
    for i in range(1, len(r)):
        if r[i] > cutoff:
            break
        f0, f1 = g[i - 1] * r[i - 1] ** 2, g[i] * r[i] ** 2
        total += 0.5 * (f0 + f1) * (r[i] - r[i - 1])
    return 4 * math.pi * number_density * total


def solvation_label(anions_in_shell: int, cations_sharing_an_anion: int) -> str:
    """SSIP: no anion in the first shell; CIP: an anion bound to one cation; AGG: an anion bridging two or more."""
    if anions_in_shell < 0 or cations_sharing_an_anion < 0:
        raise ValueError("counts cannot be negative")
    if anions_in_shell == 0:
        return "SSIP (solvent-separated ion pair)"
    if cations_sharing_an_anion <= 1:
        return "CIP (contact ion pair)"
    return "AGG (aggregate)"


def synthetic_rdf(r_max=8.0, dr=0.01, peak=2.0, width=0.15, height=8.6) -> tuple[list[float], list[float]]:
    """An illustrative Li–O g(r): zero inside the core, a sharp first peak, then about 1."""
    r = [i * dr for i in range(int(r_max / dr) + 1)]
    g = []
    for x in r:
        if x < 1.6:
            g.append(0.0)
            continue
        background = 1 - math.exp(-((x - 1.6) / 1.2) ** 2)
        g.append(background + height * math.exp(-((x - peak) ** 2) / (2 * width ** 2)))
    return r, g


if __name__ == "__main__":
    r, g = synthetic_rdf()
    cutoff = first_minimum(r, g)
    rho_oxygen = 0.024  # carbonyl and ether O atoms per angstrom^3, illustrative
    print(f"first minimum at {cutoff:.2f} A")
    print(f"Li-O coordination number up to the minimum: {coordination_number(r, g, rho_oxygen, cutoff):.1f}")
    for anions, shared in ((0, 0), (1, 1), (2, 3)):
        print(f"{anions} anion(s) in shell, anion shared by {shared} Li -> {solvation_label(anions, shared)}")
