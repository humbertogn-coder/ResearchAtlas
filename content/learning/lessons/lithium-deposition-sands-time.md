---
title: "When lithium deposition turns uneven: Sand's time"
summary: "How fast charging empties the electrolyte next to a lithium anode, the limiting current of a cell, and why the moment of depletion matters for dendritic growth."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute Sand's time for a given current, concentration and transference number.
  - Compute the limiting current of a cell and decide whether depletion can happen at all.
  - Check whether the semi-infinite assumption behind Sand's time holds.
  - Relate depletion at the surface to the change from mossy to dendritic growth.
assumptions:
  - A binary electrolyte (one salt), transport by diffusion and migration only, no convection.
  - Sand's time assumes semi-infinite diffusion, valid while sqrt(D t) is smaller than the electrode gap.
  - Electrolyte parameters in the example are illustrative values, not measurements.
references:
  - id: chazalviel-1990
    citation: "Chazalviel, J.-N. (1990). Electrochemical aspects of the generation of ramified metallic electrodeposits. Physical Review A, 42, 7355–7367."
    doi: "10.1103/PhysRevA.42.7355"
  - id: bai-2016
    citation: "Bai, P., Li, J., Brushett, F. R., & Bazant, M. Z. (2016). Transition of lithium growth mechanisms in liquid electrolytes. Energy & Environmental Science, 9, 3221–3229."
    doi: "10.1039/C6EE01674J"
---

## Concept

When a lithium anode is charged, Li⁺ is removed from the electrolyte next to it and deposited as metal. Diffusion and migration bring new ions from the bulk. At low current they keep up. At high current they cannot, and the concentration at the surface falls.

If it reaches zero, deposition can no longer be fed evenly. Ions then reach the tips of protrusions first, and growth becomes fast and branched. The time at which the surface runs out of ions is Sand's time.

## Theory

**Sand's time.** For a binary electrolyte of concentration c₀ and ambipolar diffusion coefficient D, at current density J:

t_Sand = π D (z c₀ F)² / (4 (J t_a)²)

Here t_a = 1 − t₊ is the anion transference number and F is Faraday's constant. The time falls with the square of the current. The charge passed before depletion, J · t_Sand, falls as 1/J.

**Limiting current.** In a cell with electrodes a distance L apart, a steady state exists only below

J_lim = 2 z c₀ F D / (t_a L)

Below J_lim, the surface concentration settles above zero and Sand's time never arrives. Above it, depletion is certain.

**Checking the assumption.** Sand's time assumes the depleted zone is thinner than the cell. Compare √(D t_Sand) with L. In a cell with a thin separator, √(D t) quickly exceeds L, and the limiting current is the better guide.

**What depletion means for growth.** Experiments in capillary cells show that lithium first grows as a mossy deposit from its roots. After Sand's time, it switches to fast tip growth. Mossy growth is not harmless, though: it builds up porous, high-surface-area lithium and consumes electrolyte through the SEI.

**Raising the transference number.** A higher t₊ lowers t_a and delays depletion. Electrolytes with a cation transference number close to one, such as single-ion conductors, avoid the concentration gradient altogether.

## Code

{{example:sands_time.py}}

## Example

For an illustrative 1 M carbonate electrolyte in a cell with a 1 mm gap, the script prints:

```text
limiting current for a 1000 um gap: 8.9 mA/cm2
J =  1.0 mA/cm2: below the limiting current, the surface never runs out of Li+
J =  3.0 mA/cm2: below the limiting current, the surface never runs out of Li+
J = 10.0 mA/cm2: Sand's time    519 s, 1.44 mAh/cm2 (~7.0 um of Li), diffusion length 395 um
J = 30.0 mA/cm2: Sand's time     58 s, 0.48 mAh/cm2 (~2.3 um of Li), diffusion length 132 um
```

Above the limiting current, tripling the current cuts Sand's time ninefold and the deposited capacity threefold. Both diffusion lengths are shorter than the 1 mm gap, so the semi-infinite assumption holds.

Explore the concentration profile behind these numbers. Change the current, the concentration, the diffusion coefficient and the transference number, and watch the surface concentration reach zero at Sand's time:

{{widget:lithium-deposition-lab}}

Try it yourself: repeat the calculation for a 25 µm separator. What is the limiting current now, and what does that say about depletion in a coin cell?
