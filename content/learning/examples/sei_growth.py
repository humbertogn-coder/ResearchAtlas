"""Two estimates behind SEI growth: electron tunneling through a film, and the square-root-of-time law.

Educational example for the ResearchAtlas lesson "How the SEI forms and why it keeps
growing". Standard library only. Barrier heights in eV, thicknesses in nm, times in hours.
The thickness data in the demo are synthetic, made to illustrate the fit.
"""

import math

ELECTRON_MASS = 9.1093837015e-31  # kg
HBAR = 1.054571817e-34  # J s
EV = 1.602176634e-19  # J


def decay_constant_per_nm(barrier_ev: float) -> float:
    """kappa = sqrt(2 m phi) / hbar for a rectangular barrier, in 1/nm."""
    if barrier_ev <= 0:
        raise ValueError("the barrier height must be positive")
    return math.sqrt(2 * ELECTRON_MASS * barrier_ev * EV) / HBAR * 1e-9


def tunneling_factor(thickness_nm: float, barrier_ev: float) -> float:
    """Approximate transmission exp(-2 kappa d) through a film of thickness d."""
    if thickness_nm < 0:
        raise ValueError("the thickness cannot be negative")
    return math.exp(-2 * decay_constant_per_nm(barrier_ev) * thickness_nm)


def fit_through_origin(xs: list[float], ys: list[float]) -> tuple[float, float]:
    """Least-squares slope of y = k x, and the root-mean-square residual."""
    if len(xs) != len(ys) or len(xs) < 2:
        raise ValueError("need at least two (x, y) pairs of equal length")
    k = sum(x * y for x, y in zip(xs, ys)) / sum(x * x for x in xs)
    rms = math.sqrt(sum((y - k * x) ** 2 for x, y in zip(xs, ys)) / len(xs))
    return k, rms


def compare_growth_laws(hours: list[float], thickness_nm: list[float]) -> dict:
    """Fit L = k sqrt(t) (diffusion-limited) and L = k t (reaction-limited); smaller residual fits better."""
    sqrt_k, sqrt_rms = fit_through_origin([math.sqrt(t) for t in hours], thickness_nm)
    lin_k, lin_rms = fit_through_origin(hours, thickness_nm)
    return {"sqrt": (sqrt_k, sqrt_rms), "linear": (lin_k, lin_rms)}


if __name__ == "__main__":
    for barrier in (2.0, 3.0):
        print(f"barrier {barrier:.1f} eV: kappa = {decay_constant_per_nm(barrier):.2f} /nm")
        for d in (0.5, 1.0, 2.0, 3.0):
            print(f"  film {d:.1f} nm -> tunneling factor {tunneling_factor(d, barrier):.1e}")
    # Synthetic thicknesses (nm) generated as 1.8 * sqrt(t) with small deviations.
    hours = [1, 4, 9, 16, 25, 36, 49]
    thickness = [1.9, 3.5, 5.5, 7.1, 9.1, 10.7, 12.7]
    fits = compare_growth_laws(hours, thickness)
    print(f"L = k sqrt(t): k = {fits['sqrt'][0]:.2f} nm/h^0.5, rms = {fits['sqrt'][1]:.2f} nm")
    print(f"L = k t:       k = {fits['linear'][0]:.3f} nm/h,     rms = {fits['linear'][1]:.2f} nm")
