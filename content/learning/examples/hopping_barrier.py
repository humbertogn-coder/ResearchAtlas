"""The Marcus barrier of an electron hop, and how it changes with the driving force.

Educational example for the ResearchAtlas lesson "An electron hopping between two sites".
Standard library only. Energies in eV; room temperature (kT = 0.0257 eV).
"""

import math

KT_ROOM = 0.025693  # eV at 298.15 K


def barrier(reorganization: float, driving_force: float) -> float:
    """Marcus activation free energy (dG + lambda)^2 / (4 lambda). driving_force < 0 is downhill."""
    if reorganization <= 0:
        raise ValueError("the reorganization energy must be positive")
    return (driving_force + reorganization) ** 2 / (4 * reorganization)


def relative_rate(reorganization: float, driving_force: float, kt: float = KT_ROOM) -> float:
    """Rate relative to a barrierless hop: exp(-barrier / kT)."""
    return math.exp(-barrier(reorganization, driving_force) / kt)


if __name__ == "__main__":
    lam = 0.6
    print(f"reorganization energy {lam} eV")
    for dg in (0.0, -0.3, -0.6, -0.9, -1.2):
        print(f"  dG = {dg:+.1f} eV: barrier {barrier(lam, dg):.3f} eV, relative rate {relative_rate(lam, dg):.2e}")
