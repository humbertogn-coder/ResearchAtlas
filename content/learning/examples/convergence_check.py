"""Decide when a calculation parameter is converged.

Educational example for the ResearchAtlas lesson "DFT basics".
The numbers below are SYNTHETIC. They only illustrate the bookkeeping of a
convergence test and do not come from any real calculation.
"""

from typing import Optional, Sequence, Tuple

# (plane-wave cutoff in eV, total energy in eV) for a hypothetical 2-atom cell.
SYNTHETIC_CUTOFF_SCAN = [
    (300.0, -10.8412),
    (350.0, -10.8731),
    (400.0, -10.8846),
    (450.0, -10.8887),
    (500.0, -10.8902),
    (550.0, -10.8907),
    (600.0, -10.8909),
]


def first_converged(
    scan: Sequence[Tuple[float, float]], atoms: int, tolerance_ev_per_atom: float
) -> Optional[float]:
    """Return the smallest parameter value from which the energy stays converged.

    The reference is the energy at the largest parameter value in the scan. A
    value counts as converged when it and every larger value differ from the
    reference by less than the tolerance, per atom. Returns None if only the
    reference itself satisfies the criterion, because a single point cannot
    demonstrate convergence.
    """
    if len(scan) < 2:
        raise ValueError("a convergence scan needs at least two points")
    if atoms < 1 or tolerance_ev_per_atom <= 0:
        raise ValueError("atoms must be >= 1 and the tolerance positive")
    ordered = sorted(scan)
    reference = ordered[-1][1]
    converged_from: Optional[float] = None
    for value, energy in reversed(ordered[:-1]):
        if abs(energy - reference) / atoms < tolerance_ev_per_atom:
            converged_from = value
        else:
            break
    return converged_from


if __name__ == "__main__":
    reference = SYNTHETIC_CUTOFF_SCAN[-1][1]
    print("cutoff (eV)   |E - E_ref| per atom (meV)")
    for cutoff, energy in SYNTHETIC_CUTOFF_SCAN:
        print(f"{cutoff:10.0f}   {abs(energy - reference) / 2 * 1000:8.2f}")
    for tolerance in (0.005, 0.001):
        result = first_converged(SYNTHETIC_CUTOFF_SCAN, atoms=2, tolerance_ev_per_atom=tolerance)
        print(f"tolerance {tolerance * 1000:.0f} meV/atom -> converged from {result} eV")
