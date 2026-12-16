---
title: "Which electrolyte component is reduced first?"
summary: "Placing computed reduction free energies on the Li/Li+ scale to rank solvents, additives and anions, and counting the electrons a molecule takes in a simulation."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Convert a reduction free energy into a reduction potential versus Li/Li+.
  - Predict which components are reduced at a given electrode potential.
  - Explain why the order computed for isolated molecules can change at a real interface.
  - Count electrons transferred to a molecule from its charge along a trajectory.
assumptions:
  - Reduction free energies include solvation, from an implicit or explicit solvent model.
  - The absolute potential of the standard hydrogen electrode is taken as 4.44 V; other conventions shift every value by the same amount.
  - Species, free energies and the charge trace in the example are synthetic.
references:
  - id: trasatti-1986
    citation: "Trasatti, S. (1986). The absolute electrode potential: an explanatory note. Pure and Applied Chemistry, 58, 955–966."
    doi: "10.1351/pac198658070955"
  - id: peljo-girault-2018
    citation: "Peljo, P., & Girault, H. H. (2018). Electrochemical potential window of battery electrolytes: the HOMO–LUMO misconception. Energy & Environmental Science, 11, 2306–2309."
    doi: "10.1039/C8EE01286E"
---

## Concept

An electrolyte holds several species that can take electrons: solvents, additives, salt anions, and impurities such as water. At a low-potential anode, which of them is reduced first decides what the interphase is made of. Additives are designed to be reduced before the solvent, so that their products passivate the surface first.

A calculation can rank these species. It gives a reduction free energy for each one. Placing those energies on the same scale as the electrode potential turns them into a prediction.

## Theory

**From free energy to potential.** For A + n e⁻ → Aⁿ⁻ in solution, with reduction free energy ΔG_red in eV, the absolute reduction potential is E_abs = −ΔG_red / n (in V). To compare with a battery electrode, subtract the absolute potential of the Li/Li⁺ electrode:

E (vs Li/Li⁺) = −ΔG_red / n − E_abs(Li/Li⁺)

With 4.44 V for the standard hydrogen electrode and −3.04 V for Li⁺/Li, E_abs(Li/Li⁺) = 1.40 V.

**The rule.** A species can be reduced when the electrode potential is below its reduction potential. As the anode is charged and its potential falls, species are reduced in order of decreasing reduction potential.

**Why the isolated-molecule ranking is only a start.**
- **Neighbors change the energy.** A Li⁺ ion coordinated to a solvent molecule makes it easier to reduce. An anion in the solvation shell may be reduced before the free solvent.
- **The surface changes the path.** At a metal surface, electron transfer competes with bond breaking. A molecule may decompose as it takes the electron.
- **Orbitals are not potentials.** A low LUMO energy hints at easy reduction, but the potential depends on the free energy of the whole reaction, including solvation and relaxation.

**Counting electrons in a simulation.** In AIMD at an interface, charge analysis assigns a net charge to each molecule at each frame. A drop of about one unit marks an electron transfer. Single frames fluctuate, so use a threshold for the first transfer and an average over many frames for the final count.

## Code

{{example:electrolyte_reduction.py}}

## Example

The script ranks four synthetic species. It then lists which are reduced at three electrode potentials and reads a synthetic charge trace:

```text
E_abs(Li/Li+) = 1.40 V
salt anion D  dG_red = -3.10 eV -> E = 1.70 V vs Li/Li+
additive C    dG_red = -2.85 eV -> E = 1.45 V vs Li/Li+
solvent B     dG_red = -2.25 eV -> E = 0.85 V vs Li/Li+
solvent A     dG_red = -2.05 eV -> E = 0.65 V vs Li/Li+
electrode at 1.5 V: reduced -> salt anion D
electrode at 1.0 V: reduced -> salt anion D, additive C
electrode at 0.0 V: reduced -> salt anion D, additive C, solvent B, solvent A
first frame with >= 0.5 e gained: 61; electrons gained at the end: 2.00
```

At 0 V, the potential of lithium metal, every species can be reduced. The order still matters, because the first products cover the surface and slow the reduction of everything else. The charge trace shows a molecule that took two electrons, one at a time.

Explore the conversion interactively. Change any reduction free energy, switch the convention for the hydrogen electrode, and move the electrode potential to see which species are reduced at equilibrium:

{{widget:reduction-lab}}

Try it yourself: with the other common convention, 4.28 V for the hydrogen electrode, how do the four potentials change? Does the order change?
