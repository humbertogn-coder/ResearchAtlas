---
title: "Finding barriers: the nudged elastic band method"
summary: "How a chain of images converges to the minimum energy path between two states, and how to read barriers from the result."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe what the nudged elastic band method optimizes and why the forces are projected.
  - Read forward and reverse barriers and the reaction energy from a converged path.
  - List the checks that make a computed barrier credible.
assumptions:
  - The initial and final states are known and fully relaxed.
  - One path is searched at a time; other mechanisms need their own calculations.
  - Barriers are electronic energy differences, without zero-point or entropic corrections.
  - The path energies in the example are synthetic.
references:
  - id: henkelman-uberuaga-jonsson-2000
    citation: "Henkelman, G., Uberuaga, B. P., & Jónsson, H. (2000). A climbing image nudged elastic band method for finding saddle points and minimum energy paths. The Journal of Chemical Physics, 113, 9901–9904."
    doi: "10.1063/1.1329672"
  - id: henkelman-jonsson-2000
    citation: "Henkelman, G., & Jónsson, H. (2000). Improved tangent estimate in the nudged elastic band method for finding minimum energy paths and saddle points. The Journal of Chemical Physics, 113, 9978–9985."
    doi: "10.1063/1.1323224"
---

## Concept

A rate needs a barrier, and a barrier is the energy of the saddle point between two minima. The nudged elastic band (NEB) method finds it without knowing the saddle point in advance.

It starts from the two end states and places a chain of intermediate structures, the **images**, between them. The chain is relaxed until it lies on the **minimum energy path**. The highest point of that path is the saddle point.

## Theory

**Two forces per image.** Each image feels the true force from the energy surface and a spring force from its neighbours along the chain. Used naively, the springs cut corners and the true force makes the images slide down to the minima.

**The nudge.** NEB keeps only the component of the true force perpendicular to the path, and only the component of the spring force parallel to it. The first moves the chain onto the minimum energy path; the second keeps the images evenly spaced.

**Climbing image.** Ordinary images rarely sit exactly on the saddle point. The climbing-image variant frees the highest image from its springs and inverts its force along the path, so it climbs to the saddle. Without it the barrier is underestimated.

**Reading the result.**

```text
forward barrier  = E(saddle) - E(initial)
reverse barrier  = E(saddle) - E(final)
reaction energy  = E(final)  - E(initial)
```

**Checks before using a barrier.**

- The end points are relaxed with the same settings as the images.
- Forces on all images are below the convergence threshold.
- The saddle point has exactly one imaginary vibrational frequency.
- The barrier is stable when images are added.
- The initial guess did not bias the path: a different mechanism may have a lower barrier.

**From barrier to rate.** With a prefactor, the barrier enters the Arrhenius expression, and the resulting rates feed a kinetic Monte Carlo model. An error of 0.06 eV in the barrier is a factor of ten in the rate at room temperature.

## Code

{{example:neb_profile.py}}

## Example

The script reads a **synthetic** seven-image path for a hypothetical ion hop:

```text
highest image    : 3
forward barrier  : 0.375 eV
reverse barrier  : 0.285 eV
reaction energy  : +0.090 eV
```

The final state is 0.090 eV above the initial one, so the hop is uphill and the reverse barrier is lower than the forward barrier by exactly that amount. The script refuses a path whose highest energy is an end point, because such a path has no barrier to report.

Try it yourself: at 300 K and with equal prefactors, how much faster is the reverse hop than the forward hop?
