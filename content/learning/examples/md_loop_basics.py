"""The molecular dynamics loop on one vibrating bond: forces, velocities, positions, repeat.

Educational example for the ResearchAtlas lesson "Molecular dynamics, frame by frame".
Standard library only. The bond is a harmonic O-H stretch at 3700 cm^-1; time in fs.
In ab initio MD the force would come from an electronic-structure calculation at every
step; the loop around it is exactly the same.
"""

import math

C_CM_PER_FS = 2.99792458e-5  # speed of light in cm/fs


def period_fs(wavenumber_cm: float) -> float:
    """Period of a vibration given in cm^-1."""
    return 1 / (C_CM_PER_FS * wavenumber_cm)


def run(dt_fs: float, steps: int, wavenumber_cm: float = 3700.0) -> list[float]:
    """Velocity Verlet on x'' = -w^2 x from x = 1, v = 0. Returns E(t)/E(0) after each step."""
    if dt_fs <= 0 or steps < 1:
        raise ValueError("need a positive time step and at least one step")
    w2 = (2 * math.pi * C_CM_PER_FS * wavenumber_cm) ** 2
    force = lambda x: -w2 * x  # noqa: E731 - step 2 of the loop: force from positions
    x, v = 1.0, 0.0
    f = force(x)
    e0 = 0.5 * w2
    energies = []
    for _ in range(steps):
        v += 0.5 * dt_fs * f  # step 3: half update of velocities
        x += dt_fs * v  # step 4: move
        f = force(x)  # step 2 again, at the new positions
        v += 0.5 * dt_fs * f  # step 3: second half update of velocities
        energies.append((0.5 * v * v + 0.5 * w2 * x * x) / e0)
        if not math.isfinite(energies[-1]) or energies[-1] > 1e6:
            break
    return energies


if __name__ == "__main__":
    print(f"O-H period: {period_fs(3700):.1f} fs")
    for dt in (0.25, 0.5, 1.0, 2.0, 3.0):
        trace = run(dt, int(500 / dt))
        worst = max(abs(e - 1) for e in trace)
        verdict = "blows up" if worst > 10 else f"largest energy error {worst:.1%}"
        print(f"dt = {dt:4.2f} fs ({period_fs(3700) / dt:4.1f} steps per period): {verdict}")
