"""Reduction potentials on the Li/Li+ scale, and counting electrons transferred in a simulation.

Educational example for the ResearchAtlas lesson "Which electrolyte component is reduced
first?". Standard library only. Free energies in eV, potentials in V. The species, their
free energies and the charge trace in the demo are synthetic.
"""

import math

ABSOLUTE_SHE = 4.44  # V, absolute potential of the standard hydrogen electrode (one common convention)
LITHIUM_VS_SHE = -3.04  # V, standard potential of Li+/Li


def lithium_reference(absolute_she: float = ABSOLUTE_SHE, lithium_vs_she: float = LITHIUM_VS_SHE) -> float:
    """Absolute potential of the Li/Li+ electrode, in V (1.40 V with the defaults)."""
    return absolute_she + lithium_vs_she


def reduction_potential_vs_li(delta_g_red_ev: float, electrons: int = 1, reference_v: float | None = None) -> float:
    """E vs Li/Li+ = -dG_red / n - E_abs(Li/Li+), for A + n e- -> A^n- with dG_red in eV."""
    if electrons < 1:
        raise ValueError("the number of electrons must be at least 1")
    ref = lithium_reference() if reference_v is None else reference_v
    return -delta_g_red_ev / electrons - ref


def reduced_at(potentials_vs_li: dict[str, float], electrode_vs_li: float) -> list[str]:
    """Species whose reduction potential lies above the electrode potential, highest first."""
    ordered = sorted(potentials_vs_li.items(), key=lambda item: -item[1])
    return [name for name, e_red in ordered if e_red > electrode_vs_li]


def first_transfer_frame(net_charges: list[float], threshold: float = 0.5) -> int | None:
    """First frame at which a molecule has gained at least `threshold` electrons (charges in units of e)."""
    for i, q in enumerate(net_charges):
        if -q >= threshold:
            return i
    return None


def electrons_gained(net_charges: list[float], last_frames: int = 20) -> float:
    """Average number of electrons gained over the last frames, to smooth fluctuations."""
    if not net_charges or last_frames < 1:
        raise ValueError("need at least one frame")
    tail = net_charges[-last_frames:]
    return -sum(tail) / len(tail)


def synthetic_charge_trace(frames: int = 300) -> list[float]:
    """A molecule that takes one electron near frame 60 and a second one near frame 180, with small fluctuations."""
    trace = []
    for i in range(frames):
        q = -1 / (1 + math.exp(-(i - 60) / 4)) - 1 / (1 + math.exp(-(i - 180) / 4))
        trace.append(q + 0.05 * math.sin(1.7 * i) * math.cos(0.3 * i))
    return trace


if __name__ == "__main__":
    print(f"E_abs(Li/Li+) = {lithium_reference():.2f} V")
    free_energies = {"solvent A": -2.05, "solvent B": -2.25, "additive C": -2.85, "salt anion D": -3.10}  # synthetic
    potentials = {name: reduction_potential_vs_li(g) for name, g in free_energies.items()}
    for name, e in sorted(potentials.items(), key=lambda item: -item[1]):
        print(f"{name:13s} dG_red = {free_energies[name]:+.2f} eV -> E = {e:.2f} V vs Li/Li+")
    for electrode in (1.5, 1.0, 0.0):
        print(f"electrode at {electrode:.1f} V: reduced -> {', '.join(reduced_at(potentials, electrode)) or 'none'}")
    trace = synthetic_charge_trace()
    print(f"first frame with >= 0.5 e gained: {first_transfer_frame(trace)}; electrons gained at the end: {electrons_gained(trace):.2f}")
