"""Two classic growth models: a deposit that smooths itself, and one that grows tips.

Educational example for the ResearchAtlas lesson "Even and uneven lithium deposits".
Standard library only. Heights are in atoms; the surface is periodic.

- "relaxed": each new atom lands on a random column, then moves to the lowest of the
  nearby columns, as if it had time to diffuse along the surface (slow deposition).
- "ballistic": each new atom sticks at the first contact, even on the side of a taller
  neighbor, which leaves voids and grows tips (fast deposition, no time to settle).
"""

import random
import statistics


def grow(columns: int, atoms: int, mode: str, reach: int = 2, seed: int = 1) -> list[int]:
    """Final column heights after depositing `atoms` atoms."""
    if mode not in ("relaxed", "ballistic"):
        raise ValueError("mode is 'relaxed' or 'ballistic'")
    if columns < 3 or atoms < 0:
        raise ValueError("need at least three columns and a non-negative number of atoms")
    rng = random.Random(seed)
    heights = [0] * columns
    for _ in range(atoms):
        i = rng.randrange(columns)
        if mode == "relaxed":
            nearby = [(i + d) % columns for d in range(-reach, reach + 1)]
            lowest = min(heights[j] for j in nearby)
            i = rng.choice([j for j in nearby if heights[j] == lowest])
            heights[i] += 1
        else:
            left, right = heights[(i - 1) % columns], heights[(i + 1) % columns]
            heights[i] = max(heights[i] + 1, left, right)
    return heights


def roughness(heights: list[int]) -> float:
    """Standard deviation of the heights: zero for a perfectly flat deposit."""
    return statistics.pstdev(heights)


if __name__ == "__main__":
    for mode in ("relaxed", "ballistic"):
        heights = grow(100, 2000, mode)
        print(f"{mode:9s} mean height {statistics.mean(heights):5.1f}  roughness {roughness(heights):4.1f}  tallest {max(heights)}")
