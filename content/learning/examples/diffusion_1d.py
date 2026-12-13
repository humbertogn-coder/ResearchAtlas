"""Explicit finite-difference solution of the 1D diffusion equation.

Educational example for the ResearchAtlas lesson "Continuum models: solving a
diffusion equation". Standard library only. Reduced units. Closed (no-flux)
boundaries, so the total amount of material is conserved.
"""

from typing import List


def stability_number(diffusivity: float, dt: float, dx: float) -> float:
    """D * dt / dx^2. The explicit scheme is stable only when this is at most 1/2."""
    if diffusivity <= 0 or dt <= 0 or dx <= 0:
        raise ValueError("diffusivity, dt and dx must be positive")
    return diffusivity * dt / dx**2


def step(concentration: List[float], number: float) -> List[float]:
    """One explicit time step with no-flux boundaries."""
    n = len(concentration)
    if n < 3:
        raise ValueError("at least three grid points are needed")
    new = concentration[:]
    for i in range(n):
        left = concentration[i - 1] if i > 0 else concentration[i]
        right = concentration[i + 1] if i < n - 1 else concentration[i]
        new[i] = concentration[i] + number * (left - 2.0 * concentration[i] + right)
    return new


def evolve(concentration: List[float], diffusivity: float, dt: float, dx: float, steps: int) -> List[float]:
    number = stability_number(diffusivity, dt, dx)
    for _ in range(steps):
        concentration = step(concentration, number)
    return concentration


def variance(concentration: List[float], dx: float) -> float:
    """Spatial variance of the profile, treating it as a distribution."""
    total = sum(concentration)
    mean = sum(i * dx * c for i, c in enumerate(concentration)) / total
    return sum((i * dx - mean) ** 2 * c for i, c in enumerate(concentration)) / total


if __name__ == "__main__":
    d, dx, dt = 1.0, 1.0, 0.25
    start = [0.0] * 201
    start[100] = 1.0  # all material in the middle cell
    print(f"stability number D dt / dx^2 = {stability_number(d, dt, dx):.2f}")
    for steps in (100, 400):
        profile = evolve(start, d, dt, dx, steps)
        t = steps * dt
        print(f"t = {t:6.1f}  total = {sum(profile):.6f}  variance = {variance(profile, dx):7.2f}  (2 D t = {2 * d * t:.2f})")
