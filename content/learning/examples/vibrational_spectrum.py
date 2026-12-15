"""A vibrational spectrum from a velocity time series: autocorrelation, then a windowed Fourier transform.

Educational example for the ResearchAtlas lesson "Vibrational spectra from molecular dynamics".
Standard library only. Time step in fs, wavenumbers in cm^-1. The velocity series in the
demo is synthetic: two vibrations of known frequency plus a slow drift.
"""

import math

SPEED_OF_LIGHT = 2.99792458e10  # cm / s


def autocorrelation(series: list[float], max_lag: int) -> list[float]:
    """Normalized C(tau) = <v(t) v(t + tau)> / <v(t)^2>, averaged over all time origins."""
    n = len(series)
    if not 0 < max_lag < n:
        raise ValueError("max_lag must be positive and shorter than the series")
    mean_square = sum(v * v for v in series) / n
    if mean_square == 0:
        raise ValueError("the series is identically zero")
    acf = []
    for lag in range(max_lag):
        count = n - lag
        acf.append(sum(series[i] * series[i + lag] for i in range(count)) / count / mean_square)
    return acf


def spectrum(acf: list[float], dt_fs: float, wavenumbers: list[float]) -> list[float]:
    """Cosine transform of the autocorrelation with a Hann window, normalized to a maximum of 1."""
    m = len(acf)
    window = [0.5 * (1 + math.cos(math.pi * k / m)) for k in range(m)]
    dt = dt_fs * 1e-15
    out = []
    for wn in wavenumbers:
        omega = 2 * math.pi * SPEED_OF_LIGHT * wn * dt
        total = acf[0] * window[0] + 2 * sum(acf[k] * window[k] * math.cos(omega * k) for k in range(1, m))
        out.append(total)
    top = max(out)
    return [x / top for x in out]


def peaks(wavenumbers: list[float], intensity: list[float], min_height: float = 0.2) -> list[float]:
    """Wavenumbers of local maxima higher than min_height."""
    return [wavenumbers[i] for i in range(1, len(intensity) - 1)
            if intensity[i] >= min_height and intensity[i] > intensity[i - 1] and intensity[i] >= intensity[i + 1]]


def nyquist_wavenumber(dt_fs: float) -> float:
    """Highest wavenumber a time step can represent: 1 / (2 c dt)."""
    return 1 / (2 * SPEED_OF_LIGHT * dt_fs * 1e-15)


def resolution(max_lag: int, dt_fs: float) -> float:
    """Spacing that the correlation length can resolve: 1 / (c * max_lag * dt), in cm^-1."""
    return 1 / (SPEED_OF_LIGHT * max_lag * dt_fs * 1e-15)


def synthetic_velocities(n_steps: int = 3000, dt_fs: float = 1.0, modes=((800.0, 1.0), (1750.0, 0.7))) -> list[float]:
    """Sum of cosines at the given wavenumbers (cm^-1) with the given amplitudes, plus a slow drift."""
    out = []
    for i in range(n_steps):
        t = i * dt_fs * 1e-15
        v = sum(a * math.cos(2 * math.pi * SPEED_OF_LIGHT * wn * t + 0.3 * j) for j, (wn, a) in enumerate(modes))
        out.append(v + 0.1 * math.sin(2 * math.pi * i / n_steps))
    return out


if __name__ == "__main__":
    dt, lag = 1.0, 600
    v = synthetic_velocities(dt_fs=dt)
    grid = [float(w) for w in range(0, 4001, 4)]
    intensity = spectrum(autocorrelation(v, lag), dt, grid)
    print(f"time step {dt} fs -> highest representable wavenumber {nyquist_wavenumber(dt):.0f} cm-1")
    print(f"correlation length {lag} fs -> resolution about {resolution(lag, dt):.0f} cm-1")
    print("peaks found at:", ", ".join(f"{p:.0f} cm-1" for p in peaks(grid, intensity)))
