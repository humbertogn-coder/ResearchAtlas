"""Rejection-free kinetic Monte Carlo: choosing the next event and the time step.

Educational example for the ResearchAtlas lesson "kMC event selection".
Standard library only. Rates are in 1/s, times in s.
"""

import math
import random
from typing import Sequence, Tuple


def select_event(rates: Sequence[float], u: float) -> int:
    """Return the index i of the first event whose cumulative rate exceeds u * R.

    `u` is a uniform random number in [0, 1). Event i is chosen with
    probability rates[i] / R, where R is the sum of all rates.
    """
    if not rates:
        raise ValueError("at least one event is required")
    if any(r < 0 or not math.isfinite(r) for r in rates):
        raise ValueError("rates must be finite and non-negative")
    total = math.fsum(rates)
    if total <= 0:
        raise ValueError("at least one rate must be positive")
    if not 0.0 <= u < 1.0:
        raise ValueError("u must be in [0, 1)")

    target = u * total
    cumulative = 0.0
    last_possible = 0
    for index, rate in enumerate(rates):
        if rate == 0.0:
            continue  # an event with zero rate can never be chosen
        cumulative += rate
        last_possible = index
        if target < cumulative:
            return index
    # Only reachable through floating-point rounding of the running sum.
    return last_possible


def time_increment(total_rate: float, u: float) -> float:
    """Return the waiting time -ln(u) / R for u uniform in (0, 1]."""
    if total_rate <= 0:
        raise ValueError("total rate must be positive")
    if not 0.0 < u <= 1.0:
        raise ValueError("u must be in (0, 1]")
    return -math.log(u) / total_rate


def kmc_step(rates: Sequence[float], rng: random.Random) -> Tuple[int, float]:
    """Perform one kMC step: return (event index, time increment)."""
    event = select_event(rates, rng.random())  # random() is in [0, 1)
    dt = time_increment(math.fsum(rates), 1.0 - rng.random())  # shift to (0, 1]
    return event, dt


if __name__ == "__main__":
    rates = [3.0, 1.0, 6.0]  # 1/s, illustrative values
    rng = random.Random(2024)
    counts = [0] * len(rates)
    clock = 0.0
    steps = 100_000
    for _ in range(steps):
        event, dt = kmc_step(rates, rng)
        counts[event] += 1
        clock += dt
    total = sum(rates)
    for index, rate in enumerate(rates):
        print(f"event {index}: expected {rate / total:.3f}  observed {counts[index] / steps:.3f}")
    print(f"mean time step: expected {1 / total:.4f} s  observed {clock / steps:.4f} s")
