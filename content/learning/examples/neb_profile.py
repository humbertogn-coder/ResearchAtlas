"""Read barriers and the reaction energy from a minimum energy path.

Educational example for the ResearchAtlas lesson "Finding barriers: the nudged
elastic band method". Standard library only. The image energies below are
SYNTHETIC and only illustrate how a converged path is read.
"""

from typing import Dict, Sequence

# Energies of 7 images along a hypothetical ion hop, in eV. Image 0 is the
# initial state and image 6 the final state.
SYNTHETIC_PATH_EV = [-153.420, -153.352, -153.171, -153.045, -153.118, -153.276, -153.330]


def analyze_path(energies: Sequence[float]) -> Dict[str, float]:
    """Forward and reverse barriers, reaction energy and the index of the highest image."""
    if len(energies) < 3:
        raise ValueError("a path needs the two end points and at least one image between them")
    top = max(range(len(energies)), key=lambda i: energies[i])
    if top in (0, len(energies) - 1):
        raise ValueError("the highest energy is at an end point: there is no barrier along this path")
    return {
        "saddle_image": top,
        "forward_barrier": energies[top] - energies[0],
        "reverse_barrier": energies[top] - energies[-1],
        "reaction_energy": energies[-1] - energies[0],
    }


if __name__ == "__main__":
    result = analyze_path(SYNTHETIC_PATH_EV)
    print(f"highest image    : {result['saddle_image']}")
    print(f"forward barrier  : {result['forward_barrier']:.3f} eV")
    print(f"reverse barrier  : {result['reverse_barrier']:.3f} eV")
    print(f"reaction energy  : {result['reaction_energy']:+.3f} eV")
