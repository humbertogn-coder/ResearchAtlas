---
title: "Electron transfer and hopping: Marcus theory"
summary: "How reorganization energy, driving force and electronic coupling set the rate of an electron transfer, and how hopping rates become a diffusion coefficient and a mobility."
level: intermediate
estimated_minutes: 35
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a Marcus activation energy and rate from the reorganization energy, driving force and coupling.
  - Explain the inverted region.
  - Turn hopping rates into a diffusion coefficient and, with the Einstein relation, a mobility.
  - Say what changes when the coupling is strong and charge moves in bands.
assumptions:
  - Nonadiabatic transfer, with a coupling small compared with kT and with the reorganization energy.
  - Classical treatment of the vibrations that reorganize; quantum modes are ignored.
  - Hops between equivalent sites at a fixed distance; the values in the example are illustrative.
references:
  - id: marcus-1956
    citation: "Marcus, R. A. (1956). On the theory of oxidation–reduction reactions involving electron transfer. I. The Journal of Chemical Physics, 24, 966–978."
    doi: "10.1063/1.1742723"
  - id: marcus-1993
    citation: "Marcus, R. A. (1993). Electron transfer reactions in chemistry. Theory and experiment. Reviews of Modern Physics, 65, 599–610."
    doi: "10.1103/RevModPhys.65.599"
---

## Concept

When an electron moves from one molecule or metal site to another, the atoms around both sites must adjust to the new charge. Bonds lengthen or shorten, and solvent dipoles turn. The electron can jump only when thermal motion brings the two sites to a configuration where both charge states have the same energy.

Marcus theory turns this picture into a rate. It applies to electron transfer in solution, at electrodes, and in solids where charges hop from site to site. Examples include mixed-valence oxides, organic semiconductors, and the redox-active materials used in electrochemical memory devices.

## Theory

**Two parabolas.** The free energy of the initial and final states is drawn as two parabolas along a reaction coordinate. The reorganization energy λ is the energy needed to distort the initial state into the equilibrium geometry of the final state without transferring the electron. ΔG is the driving force. The parabolas cross at an activation energy

ΔG‡ = (ΔG + λ)² / (4λ)

For a self-exchange (ΔG = 0), the barrier is λ/4.

**The rate.** When the electronic coupling H between the sites is weak, the rate is

k = (2π/ħ) |H|² (4πλk_BT)^(−1/2) exp(−(ΔG + λ)² / (4λk_BT))

The coupling sets the prefactor. The reorganization energy and driving force set the exponent.

**The inverted region.** The rate grows as the reaction becomes more downhill, until ΔG = −λ. Beyond that, it falls again. This counterintuitive prediction was later confirmed experimentally.

**From hops to transport.** For hops of length r at rate k to each of N equivalent neighbors in d dimensions:
- The diffusion coefficient is D = N k r² / (2d).
- The Einstein relation gives the mobility, μ = eD / (k_BT).

Hopping mobilities are small, typically below 1 cm²/(V·s), and they increase with temperature.

**When the picture fails.** If the coupling is comparable to λ, the charge is shared over many sites and moves in bands. Mobility is then higher, and it decreases with temperature.

**Where the numbers come from.**
- λ comes from DFT energies of each charge state in both geometries.
- H comes from the splitting of orbitals in a dimer, or from constrained-DFT calculations.
- ΔG comes from free energies of the two states, including the environment.

## Code

{{example:marcus_hopping.py}}

## Example

With an illustrative coupling of 10 meV and a reorganization energy of 0.4 eV at room temperature, the script prints:

```text
self-exchange (dG = 0): barrier 0.100 eV, k = 5.42e+10 1/s
hopping 0.5 nm in 1D: D = 1.35e-08 m2/s, mobility = 5.3e-03 cm2/(V s)
driving force and rate (lambda = 0.4 eV):
  dG = +0.0 eV -> k = 5.42e+10 1/s
  dG = -0.2 eV -> k = 1.00e+12 1/s
  dG = -0.4 eV -> k = 2.66e+12 1/s
  dG = -0.6 eV -> k = 1.00e+12 1/s
  dG = -0.8 eV -> k = 5.42e+10 1/s
```

The rate peaks at ΔG = −λ and is symmetric around it. A reaction twice as downhill as the optimum is as slow as a self-exchange. The mobility is typical of hopping transport.

Explore the full rate curve. Change the reorganization energy, the coupling and the temperature, and follow the inverted region as the driving force grows:

{{widget:marcus-lab}}

Try it yourself: halve the reorganization energy. By what factor does the self-exchange rate change, and why does it matter so much more than doubling the coupling?
