"""Plan an AIMD simulation of a metal | electrolyte interface before submitting it.

Educational example for the ResearchAtlas lesson "Setting up an AIMD simulation of an
electrode-electrolyte interface". Standard library only.

1. Count the molecules that fill an electrolyte layer at a target density.
2. Count atoms and compare the cost with a reference cell (cost grows about as N^3).
3. Write a starting INCAR for a VASP NVT run (to be checked against the manual).
4. Check equilibration of a temperature series with block averages.

All numbers are illustrative defaults, not recommendations for a particular system.
"""

import math
import statistics

AVOGADRO = 6.02214076e23


def electrolyte_counts(area_a2: float, thickness_a: float, density_g_cm3: float,
                       solvent: tuple[float, int], salt: tuple[float, int], salt_per_solvent: float) -> dict:
    """Molecules of solvent and salt that fill area x thickness at the given density.

    solvent and salt are (molar mass in g/mol, atoms per molecule or formula unit).
    """
    if min(area_a2, thickness_a, density_g_cm3, salt_per_solvent + 1) <= 0:
        raise ValueError("area, thickness and density must be positive")
    volume_cm3 = area_a2 * thickness_a * 1e-24
    unit_mass = solvent[0] + salt_per_solvent * salt[0]  # one solvent plus its share of salt, g/mol
    units = density_g_cm3 * volume_cm3 * AVOGADRO / unit_mass
    n_solvent = round(units)
    n_salt = round(units * salt_per_solvent)
    return {"solvent": n_solvent, "salt": n_salt, "atoms": n_solvent * solvent[1] + n_salt * salt[1]}


def slab_atoms(area_a2: float, layers: int, area_per_atom_a2: float) -> int:
    """Atoms in a slab of `layers` layers, each with one atom per area_per_atom."""
    if layers < 1 or area_per_atom_a2 <= 0:
        raise ValueError("need at least one layer and a positive area per atom")
    return layers * round(area_a2 / area_per_atom_a2)


def relative_cost(atoms: int, reference_atoms: int) -> float:
    """Cost per MD step relative to a reference cell, assuming cubic scaling with system size."""
    return (atoms / reference_atoms) ** 3


def incar_nvt(temperature_k: float, steps: int, timestep_fs: float = 1.0, spin: bool = False) -> str:
    """A starting INCAR for Born-Oppenheimer NVT dynamics with VASP. Check every tag in the manual."""
    lines = [
        "SYSTEM = metal | electrolyte AIMD (starting point)",
        "PREC = Normal; ENCUT = 400; EDIFF = 1E-5; ALGO = Fast; LREAL = Auto",
        "ISMEAR = 0; SIGMA = 0.05",
        "IVDW = 11            ! DFT-D3 dispersion",
        f"ISPIN = {2 if spin else 1}            ! 2 if radicals or open shells can form",
        "ISYM = 0",
        f"IBRION = 0; POTIM = {timestep_fs}; NSW = {steps}",
        f"MDALGO = 2; SMASS = 0; TEBEG = {temperature_k:g}; TEEND = {temperature_k:g}   ! Nose-Hoover NVT",
        "LWAVE = .FALSE.; LCHARG = .FALSE.",
    ]
    return "\n".join(lines)


def equilibrated_from(series: list[float], block: int, tolerance: float) -> int:
    """Index of the first block whose mean lies within `tolerance` of the mean of the last half."""
    if block < 1 or len(series) < 4 * block:
        raise ValueError("need at least four blocks")
    target = statistics.fmean(series[len(series) // 2:])
    for start in range(0, len(series) - block, block):
        if abs(statistics.fmean(series[start:start + block]) - target) <= tolerance:
            return start
    return len(series)


if __name__ == "__main__":
    area = 14.04 * 14.04  # A^2: a 4 x 4 cell of a bcc (100) surface with a = 3.51 A
    # solvent: a DME-like ether (C4H10O2); salt: an LiFSI-like imide salt (LiN(SO2F)2)
    electrolyte = electrolyte_counts(area, 16.0, 1.0, solvent=(90.12, 16), salt=(187.07, 10), salt_per_solvent=0.12)
    metal = slab_atoms(area, layers=5, area_per_atom_a2=3.51**2)
    total = electrolyte["atoms"] + metal
    print(f"electrolyte: {electrolyte['solvent']} solvent, {electrolyte['salt']} salt, {electrolyte['atoms']} atoms")
    print(f"slab: {metal} atoms; total {total} atoms; cost per step x{relative_cost(total, 200):.1f} of a 200-atom cell")
    print(incar_nvt(330, steps=15000))
    # A synthetic temperature trace: starts hot, relaxes to 330 K with fluctuations.
    temps = [330 + 120 * math.exp(-t / 400) + 15 * math.sin(t / 7.3) for t in range(6000)]
    start = equilibrated_from(temps, block=250, tolerance=5.0)
    print(f"equilibrated after step {start}; mean of the rest {statistics.fmean(temps[start:]):.1f} K")
