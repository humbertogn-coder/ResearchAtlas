"""Summarize the energy column of a plain-text simulation log.

Educational example for the ResearchAtlas lesson "Python and Linux: first steps".
Standard library only. Expects lines of the form:  step <integer> energy <float>
Every other line is ignored.
"""

import argparse
import re
from pathlib import Path
from typing import Dict, List, Tuple

LINE = re.compile(r"^step\s+(\d+)\s+energy\s+(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)\s*$")


def parse_log(text: str) -> List[Tuple[int, float]]:
    """Return (step, energy) pairs in the order they appear."""
    records = []
    for line in text.splitlines():
        match = LINE.match(line.strip())
        if match:
            records.append((int(match.group(1)), float(match.group(2))))
    return records


def summarize(records: List[Tuple[int, float]]) -> Dict[str, float]:
    if not records:
        raise ValueError("no 'step ... energy ...' lines found")
    energies = [energy for _, energy in records]
    return {
        "steps": len(records),
        "first_step": records[0][0],
        "last_step": records[-1][0],
        "last_energy": energies[-1],
        "lowest_energy": min(energies),
        "last_change": energies[-1] - energies[-2] if len(energies) > 1 else 0.0,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("logfile", type=Path)
    args = parser.parse_args()
    summary = summarize(parse_log(args.logfile.read_text(encoding="utf-8")))
    print(f"lines with an energy : {summary['steps']}")
    print(f"steps covered        : {summary['first_step']} to {summary['last_step']}")
    print(f"last energy          : {summary['last_energy']:.4f}")
    print(f"lowest energy        : {summary['lowest_energy']:.4f}")
    print(f"change in last step  : {summary['last_change']:+.4f}")


if __name__ == "__main__":
    main()
