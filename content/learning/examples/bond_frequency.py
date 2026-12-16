"""The frequency of a bond from its stiffness and the masses of its atoms.

Educational example for the ResearchAtlas lesson "From a vibrating bond to a peak".
Standard library only. Force constants in N/m, masses in atomic mass units,
wavenumbers in cm^-1.
"""

import math

AMU = 1.66053906660e-27  # kg
C_CM_PER_S = 2.99792458e10  # cm/s


def reduced_mass(m1: float, m2: float) -> float:
    if m1 <= 0 or m2 <= 0:
        raise ValueError("masses must be positive")
    return m1 * m2 / (m1 + m2)


def wavenumber(force_constant: float, m1: float, m2: float) -> float:
    """Harmonic wavenumber: (1 / 2 pi c) sqrt(k / mu)."""
    if force_constant <= 0:
        raise ValueError("the force constant must be positive")
    return math.sqrt(force_constant / (reduced_mass(m1, m2) * AMU)) / (2 * math.pi * C_CM_PER_S)


BONDS = {
    "O-H": (760, 15.999, 1.008),
    "O-D": (760, 15.999, 2.014),
    "C=O": (1200, 12.011, 15.999),
    "C-O": (500, 12.011, 15.999),
}

if __name__ == "__main__":
    for name, (k, m1, m2) in BONDS.items():
        print(f"{name}: k = {k:4d} N/m, mu = {reduced_mass(m1, m2):.3f} amu -> {wavenumber(k, m1, m2):6.0f} cm^-1")
    ratio = wavenumber(*BONDS["O-H"]) / wavenumber(*BONDS["O-D"])
    print(f"O-H / O-D ratio: {ratio:.3f}")
