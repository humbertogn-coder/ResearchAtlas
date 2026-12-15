"""Theoretical capacity of a sulfur cathode along the polysulfide ladder.

Educational example for the ResearchAtlas lesson "Lithium–sulfur: the polysulfide
ladder and where the capacity is". Standard library only. Capacities in mAh per
gram of sulfur.
"""

FARADAY = 96485.33212  # C / mol
SULFUR_MOLAR_MASS = 32.06  # g / mol
COULOMBS_PER_MAH = 3.6


def specific_capacity(electrons: float, molar_mass_g: float) -> float:
    """Charge stored per gram, in mAh/g: n F / (3.6 M)."""
    if electrons < 0 or molar_mass_g <= 0:
        raise ValueError("electrons must be non-negative and the molar mass positive")
    return electrons * FARADAY / (COULOMBS_PER_MAH * molar_mass_g)


def electrons_per_sulfur(chain_length: int) -> float:
    """Electrons taken up per S atom on the way from elemental sulfur to Li2S_x: 2 / x."""
    if chain_length < 1:
        raise ValueError("a polysulfide has at least one sulfur atom")
    return 2 / chain_length


def ladder(chain_lengths=(8, 6, 4, 2, 1)) -> list[tuple[int, float]]:
    """Cumulative capacity (mAh per g of S) reached when all sulfur is Li2S_x, for each x."""
    return [(x, specific_capacity(electrons_per_sulfur(x), SULFUR_MOLAR_MASS)) for x in chain_lengths]


if __name__ == "__main__":
    full = specific_capacity(2, SULFUR_MOLAR_MASS)
    print("all sulfur as   cumulative capacity   share of full")
    for x, capacity in ladder():
        print(f"Li2S{x if x > 1 else '':<2}          {capacity:8.0f} mAh/g        {capacity / full:6.1%}")
    upper = specific_capacity(electrons_per_sulfur(4), SULFUR_MOLAR_MASS)
    print(f"upper plateau (S8 -> Li2S4): {upper:.0f} mAh/g; lower plateau (Li2S4 -> Li2S): {full - upper:.0f} mAh/g")
