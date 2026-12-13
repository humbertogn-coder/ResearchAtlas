"""Error measures for a machine-learned interatomic potential.

Educational example for the ResearchAtlas lesson "Machine-learned interatomic
potentials: fit, then validate". Standard library only. The reference and
predicted values below are SYNTHETIC.
"""

import math
from typing import Sequence


def mean_absolute_error(reference: Sequence[float], predicted: Sequence[float]) -> float:
    _check(reference, predicted)
    return sum(abs(p - r) for r, p in zip(reference, predicted)) / len(reference)


def root_mean_squared_error(reference: Sequence[float], predicted: Sequence[float]) -> float:
    _check(reference, predicted)
    return math.sqrt(sum((p - r) ** 2 for r, p in zip(reference, predicted)) / len(reference))


def per_atom(energies: Sequence[float], atoms: Sequence[int]) -> list:
    """Total energies divided by the number of atoms in each structure."""
    if len(energies) != len(atoms) or any(n < 1 for n in atoms):
        raise ValueError("one positive atom count is needed per energy")
    return [e / n for e, n in zip(energies, atoms)]


def _check(reference: Sequence[float], predicted: Sequence[float]) -> None:
    if len(reference) != len(predicted) or not reference:
        raise ValueError("reference and prediction must be non-empty and of equal length")


if __name__ == "__main__":
    atoms = [64, 64, 96, 96, 128]
    dft_energy = [-310.52, -309.87, -465.31, -464.02, -620.75]  # eV, synthetic
    model_energy = [-310.46, -309.95, -465.40, -463.90, -620.49]
    reference = per_atom(dft_energy, atoms)
    predicted = per_atom(model_energy, atoms)
    print(f"energy MAE  = {mean_absolute_error(reference, predicted) * 1000:.2f} meV/atom")
    print(f"energy RMSE = {root_mean_squared_error(reference, predicted) * 1000:.2f} meV/atom")
