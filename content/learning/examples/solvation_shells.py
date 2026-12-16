"""Classify the first solvation shell of each lithium ion: SSIP, CIP or AGG.

Educational example for the ResearchAtlas lesson "What surrounds a lithium ion".
Standard library only. The shells below are synthetic, written by hand to look
like what a trajectory analysis returns: for each Li+, the molecules within the
first-shell cutoff, and for each anion, how many Li+ ions it touches.
"""

from collections import Counter


def classify(anion_contacts: list[int]) -> str:
    """Shell type from the number of Li+ ions each anion in the shell touches.

    SSIP: no anion in the shell (solvent-separated ion pair).
    CIP:  anions in the shell, each touching only this Li+ (contact ion pair).
    AGG:  at least one anion bridging two or more Li+ (aggregate).
    """
    if any(n < 1 for n in anion_contacts):
        raise ValueError("an anion in the shell touches at least this ion")
    if not anion_contacts:
        return "SSIP"
    return "AGG" if max(anion_contacts) >= 2 else "CIP"


def summarize(shells: list[dict]) -> dict:
    """Share of each shell type and the average number of anions per shell."""
    if not shells:
        raise ValueError("no shells to summarize")
    kinds = Counter(classify(shell["anion_contacts"]) for shell in shells)
    anions = sum(len(shell["anion_contacts"]) for shell in shells) / len(shells)
    return {"shares": {k: kinds[k] / len(shells) for k in ("SSIP", "CIP", "AGG")}, "anions_per_shell": anions}


DILUTE = [{"solvent": 4, "anion_contacts": []}] * 8 + [{"solvent": 3, "anion_contacts": [1]}] * 2
CONCENTRATED = [{"solvent": 1, "anion_contacts": [2, 2, 3]}] * 6 + [{"solvent": 2, "anion_contacts": [1, 2]}] * 4

if __name__ == "__main__":
    for name, shells in (("dilute", DILUTE), ("concentrated", CONCENTRATED)):
        result = summarize(shells)
        shares = ", ".join(f"{k} {v:.0%}" for k, v in result["shares"].items())
        print(f"{name:13s} {shares}; anions per shell {result['anions_per_shell']:.1f}")
