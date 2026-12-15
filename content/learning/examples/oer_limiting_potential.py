"""Limiting potential and overpotential of the oxygen evolution reaction from adsorption free energies.

Educational example for the ResearchAtlas lesson "Oxygen evolution with the computational
hydrogen electrode". Standard library only. Free energies in eV at 0 V versus the
reversible hydrogen electrode (RHE); potentials in V. The adsorption free energies in
the demo are invented to illustrate the procedure.
"""

EQUILIBRIUM_POTENTIAL = 1.23  # V vs RHE for 2 H2O -> O2 + 4 (H+ + e-)
TOTAL_FREE_ENERGY = 4 * EQUILIBRIUM_POTENTIAL  # 4.92 eV for the four steps together


def step_free_energies(g_oh: float, g_o: float, g_ooh: float) -> list[float]:
    """The four proton-coupled electron transfer steps:
    * + H2O -> OH*;  OH* -> O*;  O* + H2O -> OOH*;  OOH* -> * + O2."""
    return [g_oh, g_o - g_oh, g_ooh - g_o, TOTAL_FREE_ENERGY - g_ooh]


def limiting_potential(g_oh: float, g_o: float, g_ooh: float) -> tuple[float, int]:
    """Lowest potential at which every step is downhill, and the index (1-4) of the step that sets it."""
    steps = step_free_energies(g_oh, g_o, g_ooh)
    largest = max(steps)
    return largest, steps.index(largest) + 1


def overpotential(g_oh: float, g_o: float, g_ooh: float) -> float:
    """Theoretical overpotential: limiting potential minus 1.23 V."""
    return limiting_potential(g_oh, g_o, g_ooh)[0] - EQUILIBRIUM_POTENTIAL


def overpotential_with_scaling(descriptor: float, ooh_oh_offset: float = 3.2) -> float:
    """Overpotential as a function of G_O - G_OH when G_OOH = G_OH + offset (steps 1 and 4 assumed not limiting)."""
    return max(descriptor, ooh_oh_offset - descriptor) - EQUILIBRIUM_POTENTIAL


if __name__ == "__main__":
    surfaces = {"oxide A": (0.9, 2.4, 4.1), "oxide B": (1.4, 3.3, 4.5)}  # invented values
    for name, (g_oh, g_o, g_ooh) in surfaces.items():
        steps = step_free_energies(g_oh, g_o, g_ooh)
        u_l, step = limiting_potential(g_oh, g_o, g_ooh)
        print(f"{name}: steps = {', '.join(f'{s:.2f}' for s in steps)} eV -> U_L = {u_l:.2f} V (step {step}), eta = {u_l - EQUILIBRIUM_POTENTIAL:.2f} V")
    print("with G_OOH = G_OH + 3.2 eV:")
    for d in (1.2, 1.6, 2.0):
        print(f"  G_O - G_OH = {d:.1f} eV -> eta = {overpotential_with_scaling(d):.2f} V")
