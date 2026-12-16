"""Electrons per sulfur along the polysulfide ladder, and capacity lost to the shuttle.

Educational example for the ResearchAtlas lesson "Sulfur on its way to Li2S".
Standard library only. Capacities in mAh per gram of sulfur.
"""

FARADAY = 96485.33212  # C/mol
SULFUR_MOLAR_MASS = 32.06  # g/mol


def electrons_per_sulfur(chain_length: int) -> float:
    """S8 -> Li2Sx takes 2 electrons per x sulfur atoms."""
    if chain_length < 1:
        raise ValueError("a chain has at least one sulfur atom")
    return 2 / chain_length


def capacity(chain_length: int) -> float:
    """Capacity reached when all sulfur has become Li2Sx (mAh/g of S)."""
    return electrons_per_sulfur(chain_length) * FARADAY / (3.6 * SULFUR_MOLAR_MASS)


def remaining_after(cycles: int, loss_per_cycle: float) -> float:
    """Fraction of the capacity left when a fixed fraction of the sulfur is lost every cycle."""
    if not 0 <= loss_per_cycle < 1 or cycles < 0:
        raise ValueError("loss must be in [0, 1) and cycles >= 0")
    return (1 - loss_per_cycle) ** cycles


if __name__ == "__main__":
    for x in (8, 6, 4, 2, 1):
        print(f"all sulfur as Li2S{x if x > 1 else ''}: {electrons_per_sulfur(x):.2f} e per S, {capacity(x):6.0f} mAh/g")
    for loss in (0.001, 0.005, 0.01):
        print(f"losing {loss:.1%} per cycle: {remaining_after(100, loss):.0%} left after 100 cycles, {remaining_after(500, loss):.0%} after 500")
