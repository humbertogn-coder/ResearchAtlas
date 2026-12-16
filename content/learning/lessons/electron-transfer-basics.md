---
title: "An electron hopping between two sites"
summary: "Watch an electron wait for the atoms around it to rearrange before it can jump, and discover why pushing harder can make the jump slower."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain why an electron transfer needs the surrounding atoms to rearrange first.
  - Read a two-parabola diagram and find the crossing point.
  - Predict how the reorganization energy and the driving force change the rate.
  - Explain the inverted region in words.
assumptions:
  - The animation uses an exaggerated temperature so that hops are visible within seconds.
  - Every arrival at the crossing point has the same chance of leading to a hop (weak coupling).
references:
  - id: marcus-1993
    citation: "Marcus, R. A. (1993). Electron transfer reactions in chemistry. Theory and experiment. Reviews of Modern Physics, 65, 599–610."
    doi: "10.1103/RevModPhys.65.599"
---

## Concept

Electrons move between molecules, ions and sites in solids all the time: in batteries, in catalysis, in the materials being developed for brain-like (neuromorphic) computing, where a device stores information in how easily charge hops. A single hop looks simple, but there is a catch. When the electron changes place, the atoms around both sites must rearrange, and they are far slower than the electron. So the electron waits until thermal motion happens to bring the atoms into an arrangement where the jump costs nothing.

Watch it happen:

{{widget:electron-hopping}}

- On the left, the electron (e⁻) sits on the donor and occasionally jumps to the acceptor.
- On the right, the ball shows the arrangement of the atoms. It jiggles on the curve of the current state.
- The electron can jump only where the two curves cross. There, the energy is the same before and after the jump.

## Theory

**Two parabolas.** The energy of each state, as the atoms move, is roughly a parabola. The curve for "electron on the acceptor" is shifted sideways, because the atoms prefer a different arrangement, and up or down by the **driving force** ΔG.

**The reorganization energy, λ.** This is the energy it would cost to push the atoms into the final arrangement without moving the electron. Large rearrangements, such as a big change in bond lengths or a solvent shell that must reorient, mean a large λ.

**The barrier.** The crossing point sets the barrier:

$$
\Delta G^\ddagger = \frac{(\Delta G + \lambda)^2}{4\lambda}
$$

With no driving force it is λ/4. A more favorable (more negative) ΔG lowers it, until it vanishes at ΔG = −λ.

**The inverted region.** Push ΔG even more negative and the crossing climbs up the other side: the barrier grows again, and the hop gets *slower*. This surprising prediction of Marcus theory was later confirmed by experiment. Move the driving-force slider below −λ in the animation to see the crossing point rise again.

## Code

The script computes the barrier and the rate relative to a barrierless hop for several driving forces.

{{example:hopping_barrier.py}}

## Example

```text
reorganization energy 0.6 eV
  dG = +0.0 eV: barrier 0.150 eV, relative rate 2.91e-03
  dG = -0.3 eV: barrier 0.037 eV, relative rate 2.32e-01
  dG = -0.6 eV: barrier 0.000 eV, relative rate 1.00e+00
  dG = -0.9 eV: barrier 0.038 eV, relative rate 2.32e-01
  dG = -1.2 eV: barrier 0.150 eV, relative rate 2.91e-03
```

The rate is fastest at ΔG = −λ and falls symmetrically on both sides: a hop with ΔG = −1.2 eV is as slow as one with no driving force at all. (The two middle barriers are both 0.0375 eV; they print differently only because of rounding.)

Try it: with λ = 1.0 eV, which driving force gives the fastest hop, and how much slower is a self-exchange (ΔG = 0)?
