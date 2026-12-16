"""Lower an electrode potential step by step and record which species are reduced, in order.

Educational example for the ResearchAtlas lesson "Who takes the electron first".
Standard library only. The four species and their reduction potentials (V vs Li/Li+)
are synthetic; they match the animation and the intermediate lesson.
"""

SPECIES = {"salt anion D": 1.70, "additive C": 1.45, "solvent B": 0.85, "solvent A": 0.65}


def sweep(potentials: dict[str, float], start: float = 3.0, stop: float = 0.0, step: float = 0.05) -> list[tuple[str, float]]:
    """Return (species, electrode potential at which it was first reduced), in order of reduction."""
    if step <= 0 or stop > start:
        raise ValueError("sweep downward with a positive step")
    reduced: list[tuple[str, float]] = []
    n = 0
    while True:
        electrode = round(start - n * step, 10)
        if electrode < stop - 1e-12:
            break
        for name, e_red in sorted(potentials.items(), key=lambda item: -item[1]):
            if electrode <= e_red and name not in dict(reduced):
                reduced.append((name, electrode))
        n += 1
    return reduced


if __name__ == "__main__":
    for name, at in sweep(SPECIES):
        print(f"{name:13s} reduced once the electrode reaches {at:.2f} V (its potential: {SPECIES[name]:.2f} V)")
