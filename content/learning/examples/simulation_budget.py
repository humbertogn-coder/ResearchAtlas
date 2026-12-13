"""How much simulated time fits in a computing budget.

Educational example for the ResearchAtlas lesson "Ab initio molecular dynamics:
when it is worth the cost". Standard library only. The costs per step below are
ILLUSTRATIVE ORDERS OF MAGNITUDE chosen for the exercise, not benchmarks.
"""

FS_PER_PS = 1000.0


def steps_needed(simulated_ps: float, time_step_fs: float) -> int:
    if simulated_ps <= 0 or time_step_fs <= 0:
        raise ValueError("simulated time and time step must be positive")
    return int(round(simulated_ps * FS_PER_PS / time_step_fs))


def wall_hours(simulated_ps: float, time_step_fs: float, seconds_per_step: float) -> float:
    if seconds_per_step <= 0:
        raise ValueError("seconds per step must be positive")
    return steps_needed(simulated_ps, time_step_fs) * seconds_per_step / 3600.0


def reachable_ps(budget_hours: float, time_step_fs: float, seconds_per_step: float) -> float:
    if budget_hours <= 0 or time_step_fs <= 0 or seconds_per_step <= 0:
        raise ValueError("all arguments must be positive")
    return budget_hours * 3600.0 / seconds_per_step * time_step_fs / FS_PER_PS


if __name__ == "__main__":
    # Illustrative costs for a cell of a few hundred atoms on one compute node.
    cases = {
        "AIMD (DFT forces)": {"time_step_fs": 1.0, "seconds_per_step": 30.0},
        "Machine-learned potential": {"time_step_fs": 1.0, "seconds_per_step": 0.05},
        "Classical force field": {"time_step_fs": 1.0, "seconds_per_step": 0.002},
    }
    budget = 48.0  # hours
    for name, case in cases.items():
        print(f"{name:28s} {reachable_ps(budget, **case):12.1f} ps in {budget:.0f} h")
