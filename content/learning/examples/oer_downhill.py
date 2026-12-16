"""Which steps of oxygen evolution are uphill at a given potential?

Educational example for the ResearchAtlas lesson "Four steps from water to oxygen".
Standard library only. Free energies in eV at U = 0 V versus the reversible hydrogen
electrode; the values are those of the synthetic oxide A of the intermediate lesson.
Each step releases one proton and one electron, so a potential U lowers it by U (in eV).
"""

LEVELS = {"H2O + *": 0.0, "OH*": 0.90, "O*": 2.40, "OOH*": 4.10, "O2 + *": 4.92}


def steps_at(levels: dict[str, float], potential: float) -> list[tuple[str, float]]:
    """(step name, free-energy change in eV) of each step at the applied potential."""
    names = list(levels)
    if len(names) < 2:
        raise ValueError("need at least two states")
    return [(f"{a} -> {b}", levels[b] - levels[a] - potential) for a, b in zip(names, names[1:])]


def limiting_potential(levels: dict[str, float]) -> float:
    """Lowest potential at which every step is downhill: the largest step at U = 0."""
    return max(dg for _, dg in steps_at(levels, 0.0))


if __name__ == "__main__":
    for potential in (0.0, 1.23, 1.70):
        uphill = [f"{name} (+{dg:.2f} eV)" for name, dg in steps_at(LEVELS, potential) if dg > 0]
        print(f"U = {potential:.2f} V: uphill steps: {', '.join(uphill) or 'none'}")
    print(f"limiting potential {limiting_potential(LEVELS):.2f} V, overpotential {limiting_potential(LEVELS) - 1.23:.2f} V")
