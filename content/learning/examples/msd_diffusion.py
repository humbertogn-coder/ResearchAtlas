"""Diffusion coefficient from the mean squared displacement (MSD).

Educational example for the ResearchAtlas lesson "Diffusion from mean squared
displacement". Standard library only. The trajectory is a SYNTHETIC random walk,
generated here so that the expected answer is known.
"""

import random
from typing import List, Sequence, Tuple

Position = Tuple[float, float, float]


def random_walk(steps: int, step_length: float, rng: random.Random) -> List[Position]:
    """Unwrapped positions of one particle hopping +-step_length along one random axis per step."""
    x = [0.0, 0.0, 0.0]
    trajectory = [tuple(x)]
    for _ in range(steps):
        axis = rng.randrange(3)
        x[axis] += step_length if rng.random() < 0.5 else -step_length
        trajectory.append(tuple(x))
    return trajectory


def mean_squared_displacement(trajectories: Sequence[Sequence[Position]], lag: int) -> float:
    """MSD at one lag, averaged over particles and over all time origins."""
    if lag < 1:
        raise ValueError("lag must be at least 1 frame")
    total, count = 0.0, 0
    for trajectory in trajectories:
        if lag >= len(trajectory):
            raise ValueError("lag is longer than the trajectory")
        for start in range(len(trajectory) - lag):
            a, b = trajectory[start], trajectory[start + lag]
            total += sum((q - p) ** 2 for p, q in zip(a, b))
            count += 1
    return total / count


def diffusion_coefficient(msd: float, time: float, dimensions: int = 3) -> float:
    """Einstein relation in the diffusive regime: MSD = 2 * d * D * t."""
    if time <= 0 or dimensions < 1:
        raise ValueError("time must be positive and dimensions at least 1")
    return msd / (2 * dimensions * time)


if __name__ == "__main__":
    rng = random.Random(7)
    hop, dt = 1.0, 1.0  # reduced units: one hop of length 1 per time unit
    walkers = [random_walk(2000, hop, rng) for _ in range(40)]
    print("expected D = hop^2 / (6 dt) = %.4f" % (hop**2 / (6 * dt)))
    for lag in (10, 50, 200):
        msd = mean_squared_displacement(walkers, lag)
        print(f"lag {lag:4d}: MSD = {msd:8.2f}   D = {diffusion_coefficient(msd, lag * dt):.4f}")
