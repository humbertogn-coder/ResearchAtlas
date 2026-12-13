"""Velocity Verlet integration of a 1D harmonic oscillator.

Educational example for the ResearchAtlas lesson "Molecular dynamics: the time step".
Standard library only. Reduced units: mass m = 1 and spring constant k = 1, so the
angular frequency is 1 and the period is 2*pi.
"""

import math
from typing import List, Tuple


def force(x: float, k: float = 1.0) -> float:
    return -k * x


def total_energy(x: float, v: float, m: float = 1.0, k: float = 1.0) -> float:
    return 0.5 * m * v * v + 0.5 * k * x * x


def velocity_verlet(x: float, v: float, dt: float, steps: int, m: float = 1.0, k: float = 1.0) -> List[Tuple[float, float]]:
    """Return the trajectory [(x, v), ...] including the initial state."""
    if dt <= 0 or steps < 0:
        raise ValueError("dt must be positive and steps non-negative")
    trajectory = [(x, v)]
    f = force(x, k)
    for _ in range(steps):
        v_half = v + 0.5 * dt * f / m
        x = x + dt * v_half
        f = force(x, k)
        v = v_half + 0.5 * dt * f / m
        trajectory.append((x, v))
    return trajectory


def max_relative_energy_error(dt: float, periods: float = 20.0) -> float:
    """Largest |E(t) - E(0)| / E(0) over roughly `periods` oscillation periods."""
    steps = int(round(periods * 2.0 * math.pi / dt))
    trajectory = velocity_verlet(1.0, 0.0, dt, steps)
    e0 = total_energy(*trajectory[0])
    return max(abs(total_energy(x, v) - e0) / e0 for x, v in trajectory)


if __name__ == "__main__":
    print("dt (units of 1/omega)   max relative energy error over 20 periods")
    for dt in (0.05, 0.1, 0.2, 0.5, 1.0, 1.9, 2.1):
        print(f"{dt:8.2f}                 {max_relative_energy_error(dt):.3e}")
