"""The toy model behind the SEI animation: a layer that slows its own growth.

Educational example for the ResearchAtlas lesson "The SEI: a protective layer that
builds itself". Standard library only. Thickness is in arbitrary units, time in steps.

Each step, a number of electrons leave the metal. An electron gets through a layer of
thickness L with probability exp(-L / decay_length) + leak. Each one that gets through
decomposes one electrolyte molecule, and the solid products add to the layer.
"""

import math
import random


def crossing_probability(thickness: float, decay_length: float, leak: float = 0.0) -> float:
    """Chance that one electron gets through the layer (capped at 1)."""
    if thickness < 0 or decay_length <= 0 or leak < 0:
        raise ValueError("thickness and leak must be >= 0, decay length > 0")
    return min(1.0, math.exp(-thickness / decay_length) + leak)


def grow_layer(steps: int, electrons_per_step: int = 20, decay_length: float = 1.0,
               growth_per_reduction: float = 0.05, leak: float = 0.0, seed: int = 7) -> list[float]:
    """Thickness after each step. The same seed always gives the same history."""
    rng = random.Random(seed)
    thickness = 0.0
    history = []
    for _ in range(steps):
        p = crossing_probability(thickness, decay_length, leak)
        crossed = sum(1 for _ in range(electrons_per_step) if rng.random() < p)
        thickness += crossed * growth_per_reduction
        history.append(thickness)
    return history


if __name__ == "__main__":
    for leak in (0.0, 0.01):
        history = grow_layer(400, leak=leak)
        marks = ", ".join(f"step {n}: {history[n - 1]:.2f}" for n in (10, 50, 100, 200, 400))
        print(f"leak {leak:.2f} -> {marks}")
