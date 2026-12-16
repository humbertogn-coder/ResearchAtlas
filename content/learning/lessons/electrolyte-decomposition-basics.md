---
title: "Who takes the electron first"
summary: "Lower the potential of an anode and watch the species of an electrolyte take electrons one after another, in an order set by their reduction potentials."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain why lowering an electrode's potential makes it a stronger electron donor.
  - Predict which species of an electrolyte is reduced first.
  - Explain why additives are designed to be reduced before the solvent.
assumptions:
  - Each species takes one electron at a single, sharp reduction potential.
  - The four species and their potentials are synthetic.
references:
  - id: peljo-girault-2018
    citation: "Peljo, P., & Girault, H. H. (2018). Electrochemical potential window of battery electrolytes: the HOMO–LUMO misconception. Energy & Environmental Science, 11, 2306–2309."
    doi: "10.1039/C8EE01286E"
---

## Concept

When a battery charges, its anode is pushed to lower and lower potentials. Lowering the potential of an electrode raises the energy of the electrons inside it. At some point they have enough energy to jump onto molecules of the electrolyte. Every molecule has its own threshold, its **reduction potential**.

Press play, or drag the potential yourself:

{{widget:reduction-ladder}}

- The blue band on the left is the sea of electrons in the anode. Its top edge is the **Fermi level**.
- The dashed lines on the right are the empty levels of four species: a salt anion, an additive and two solvents.
- When the Fermi level rises past a level, an electron jumps and the species breaks apart.

The order never changes: the species with the highest reduction potential goes first.

## Theory

**Potential and electron energy point in opposite directions.** A potential is an energy per charge, and electrons are negative. So *lower* electrode potential means *higher* electron energy. That is why the axis in the animation has 0 V at the top.

**The rule.** A species can be reduced when the electrode potential is below its reduction potential. As the potential falls, species are reduced in order of decreasing reduction potential.

**Why order matters.** The first products cover the surface. If they block electrons, the species further down the ladder are protected. This is the idea behind **additives**: molecules added in small amounts, chosen to be reduced before the solvent so that their products form the first, protective layer.

**A common shortcut, and its limits.** People often compare orbital energies, the LUMO of each molecule, instead of reduction potentials. A low LUMO hints at easy reduction, but the real potential also depends on how the molecule relaxes after taking the electron and on the solvent around it. The intermediate lesson computes potentials from reduction free energies instead.

## Code

The script sweeps the electrode potential downward in steps of 0.05 V and records when each species is first reduced.

{{example:reduction_sweep.py}}

## Example

```text
salt anion D  reduced once the electrode reaches 1.70 V (its potential: 1.70 V)
additive C    reduced once the electrode reaches 1.45 V (its potential: 1.45 V)
solvent B     reduced once the electrode reaches 0.85 V (its potential: 0.85 V)
solvent A     reduced once the electrode reaches 0.65 V (its potential: 0.65 V)
```

Lithium metal sits at 0 V, below all four. On lithium, everything can be reduced; what decides the interphase is which species gets there first and how well its products block the rest.

Try it: give solvent A a potential of 1.60 V. Where does it now fall in the order, and what would that mean for the additive?
