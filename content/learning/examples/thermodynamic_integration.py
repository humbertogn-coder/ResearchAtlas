"""Free-energy profile from constrained simulations: block averages and thermodynamic integration.

Educational example for the ResearchAtlas lesson "Free-energy barriers from constrained
molecular dynamics". Standard library only. The coordinate xi is a distance in angstrom,
forces in eV/angstrom, free energies in eV.

The "measurements" are synthetic: for each window, a correlated time series of the
constraint force is generated around a known mean force, so that the result can be
compared with the exact answer. With real simulations, the series comes from the
output of the constrained run (for example the blue-moon output of an AIMD code).
"""

import math
import random
import statistics


def exact_mean_force(xi: float) -> float:
    """Mean force -dA/dxi of the model profile A(xi) = 0.45 * sin^2(pi (xi - 2.0) / 2.0) on [2, 4] angstrom."""
    return -0.45 * math.pi / 2.0 * math.sin(math.pi * (xi - 2.0))


def correlated_series(mean: float, sigma: float, correlation: float, n: int, rng: random.Random) -> list[float]:
    """AR(1) series: x_t = mean + correlation (x_{t-1} - mean) + noise. Mimics a force sampled every MD step."""
    if not 0 <= correlation < 1 or n < 2:
        raise ValueError("correlation in [0, 1) and at least two samples")
    x = mean
    out = []
    scale = sigma * math.sqrt(1 - correlation**2)
    for _ in range(n):
        x = mean + correlation * (x - mean) + rng.gauss(0, scale)
        out.append(x)
    return out


def block_error(series: list[float], blocks: int = 10) -> float:
    """Standard error of the mean from block averages, valid when blocks are longer than the correlation time."""
    if blocks < 2 or len(series) < 2 * blocks:
        raise ValueError("need at least two blocks of two samples")
    size = len(series) // blocks
    means = [statistics.fmean(series[i * size:(i + 1) * size]) for i in range(blocks)]
    return statistics.stdev(means) / math.sqrt(blocks)


def integrate(xis: list[float], forces: list[float], errors: list[float]) -> tuple[list[float], list[float]]:
    """Trapezoid integration of dA/dxi = -force, with propagated (uncorrelated) window errors."""
    if not len(xis) == len(forces) == len(errors) or len(xis) < 2:
        raise ValueError("need matching lists of at least two windows")
    profile, sigma = [0.0], [0.0]
    for k in range(1, len(xis)):
        h = xis[k] - xis[k - 1]
        profile.append(profile[-1] - h * (forces[k] + forces[k - 1]) / 2)
        # A(xi_k) is a weighted sum of the window forces: trapezoid weights are half an
        # interval at the two ends and a full (average) interval inside. Each window
        # error enters once, with its weight.
        weights = [(xis[1] - xis[0]) / 2] + [(xis[i + 1] - xis[i - 1]) / 2 for i in range(1, k)] + [h / 2]
        sigma.append(math.sqrt(sum((w * errors[i]) ** 2 for i, w in enumerate(weights))))
    return profile, sigma


if __name__ == "__main__":
    rng = random.Random(3)
    xis = [2.0 + 0.2 * i for i in range(11)]
    forces, errors = [], []
    for xi in xis:
        series = correlated_series(exact_mean_force(xi), sigma=0.8, correlation=0.95, n=4000, rng=rng)
        naive = statistics.stdev(series) / math.sqrt(len(series))
        forces.append(statistics.fmean(series))
        errors.append(block_error(series))
        if xi in (2.0, 3.0):
            print(f"window {xi:.1f} A: mean force {forces[-1]:+.3f} eV/A, naive error {naive:.3f}, block error {errors[-1]:.3f}")
    profile, sigma = integrate(xis, forces, errors)
    top = max(range(len(profile)), key=profile.__getitem__)
    print(f"barrier {profile[top]:.3f} +/- {sigma[top]:.3f} eV at {xis[top]:.1f} A (exact 0.450 eV at 3.0 A)")
    print(f"end point {profile[-1]:+.3f} +/- {sigma[-1]:.3f} eV (exact 0.000 eV)")
