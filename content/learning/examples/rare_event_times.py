"""How long would a plain simulation wait for a barrier crossing?

Educational example for the ResearchAtlas lesson "Barriers that simulations rarely cross".
Standard library only. Energies in eV, temperature in K, times in seconds.
Uses the transition-state-theory estimate rate = nu * exp(-dF / kT), with an attempt
frequency nu of about 1e13 per second, typical of atomic vibrations.
"""

import math

K_B = 8.617333262e-5  # eV/K


def mean_waiting_time(barrier_ev: float, temperature_k: float = 300.0, attempt_hz: float = 1e13) -> float:
    """Average time between crossings of a free-energy barrier."""
    if barrier_ev < 0 or temperature_k <= 0 or attempt_hz <= 0:
        raise ValueError("barrier >= 0, temperature > 0, attempt frequency > 0")
    return 1 / (attempt_hz * math.exp(-barrier_ev / (K_B * temperature_k)))


def human(seconds: float) -> str:
    for unit, size in (("s", 1), ("ms", 1e-3), ("µs", 1e-6), ("ns", 1e-9), ("ps", 1e-12), ("fs", 1e-15)):
        if seconds >= size:
            return f"{seconds / size:.3g} {unit}"
    return f"{seconds:.1e} s"


if __name__ == "__main__":
    aimd_reach = 50e-12  # a long AIMD run
    for barrier in (0.1, 0.2, 0.3, 0.5, 0.8):
        wait = mean_waiting_time(barrier)
        runs = wait / aimd_reach
        print(f"barrier {barrier:.1f} eV ({barrier / (K_B * 300):4.1f} kT): one crossing every {human(wait):>9s}"
              f" = {runs:9.3g} runs of 50 ps")
