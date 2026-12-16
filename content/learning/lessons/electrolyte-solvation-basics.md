---
title: "What surrounds a lithium ion"
summary: "See how solvent molecules and anions arrange around Li⁺ in a dilute, a concentrated and a localized high-concentration electrolyte, and why that arrangement decides what reaches the anode."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe the first solvation shell of a lithium ion in words.
  - Tell solvent-separated ion pairs, contact ion pairs and aggregates apart.
  - Explain what a diluent does in a localized high-concentration electrolyte.
  - Connect the solvation shell to the kind of SEI that forms.
assumptions:
  - The pictures and counts in the animation are illustrative, not the result of a simulation.
  - Shell types are defined by a single distance cutoff, as in most trajectory analyses.
references:
  - id: yamada-2019
    citation: "Yamada, Y., Wang, J., Ko, S., Watanabe, E., & Yamada, A. (2019). Advances and issues in developing salt-concentrated battery electrolytes. Nature Energy, 4, 269–280."
    doi: "10.1038/s41560-019-0336-z"
---

## Concept

A lithium ion in a liquid electrolyte is never alone. Its positive charge pulls the oxygen atoms of nearby solvent molecules, and sometimes the negative anions of the salt, into a tight first **solvation shell**. Whatever sits in that shell travels with the ion and reaches the electrode with it.

Switch between the three electrolytes and watch how the shell changes:

{{widget:solvation-shells}}

- **Dilute (about 1 M).** Plenty of solvent. Each Li⁺ is surrounded by solvent molecules, and the anions float freely. These are **solvent-separated ion pairs**.
- **High concentration.** Too little solvent to go around. Anions enter the shell, and one anion can touch two or three Li⁺ ions at once. These are **contact ion pairs** and **aggregates**.
- **Localized high concentration.** A third liquid, the **diluent**, is added. It mixes with the solvent but hardly binds Li⁺. The anion-rich clusters survive; they are just spread out.

## Theory

**Why the shell matters.** At a lithium metal anode, the species in the shell are the first to meet electrons. A shell full of solvent gives solvent decomposition and an organic, often fragile SEI. A shell full of anions gives anion decomposition and an inorganic SEI rich in LiF, which tends to protect lithium better.

**The trade-off of concentration.** Packing in more salt puts anions into the shell, but the liquid becomes viscous, conducts poorly and costs more. A good diluent keeps the local structure of the concentrated electrolyte while bringing the viscosity and cost back down. A diluent must:
- mix with the solvent,
- barely coordinate Li⁺, so it stays outside the shell,
- be stable at both electrodes.

Fluorinated ethers are a common choice.

**How simulations see the shell.** In a molecular dynamics trajectory, each Li⁺ is examined frame by frame. Every molecule closer than a cutoff distance counts as part of the first shell. Counting solvents and anions, and checking whether an anion touches more than one Li⁺, sorts every shell into one of the three types. The intermediate lesson shows where that cutoff comes from: the first minimum of the radial distribution function.

## Code

This script does that sorting on hand-made shells. In a real analysis, the lists come from the trajectory.

{{example:solvation_shells.py}}

## Example

```text
dilute        SSIP 80%, CIP 20%, AGG 0%; anions per shell 0.2
concentrated  SSIP 0%, CIP 0%, AGG 100%; anions per shell 2.6
```

In the dilute electrolyte, four out of five lithium ions have no anion in their shell. In the concentrated one, every shell is an aggregate, with more than two anions on average. A localized high-concentration electrolyte aims for the second result with the viscosity of the first.

Try it: add a shell `{"solvent": 2, "anion_contacts": [1, 1]}` to the dilute list. Which type does it count as, and how does the share change?
