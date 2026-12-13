---
title: "Diffusion from mean squared displacement"
summary: "Turn a molecular dynamics trajectory into a diffusion coefficient with the Einstein relation, and recognize when the result cannot be trusted."
level: introductory
estimated_minutes: 25
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a mean squared displacement averaged over particles and time origins.
  - Extract a diffusion coefficient from the linear regime with the Einstein relation.
  - Name the checks that tell a diffusive regime from a ballistic or caged one.
assumptions:
  - Positions are unwrapped, so jumps across periodic boundaries are not folded back.
  - The system is in equilibrium and the motion is diffusive at the lags that are fitted.
  - The example trajectory is a synthetic random walk with a known diffusion coefficient.
references:
  - id: einstein-1905
    citation: "Einstein, A. (1905). Über die von der molekularkinetischen Theorie der Wärme geforderte Bewegung von in ruhenden Flüssigkeiten suspendierten Teilchen. Annalen der Physik, 322, 549–560."
    doi: "10.1002/andp.19053220806"
  - id: allen-tildesley-2017
    citation: "Allen, M. P., & Tildesley, D. J. (2017). Computer Simulation of Liquids (2nd ed.). Oxford University Press."
  - id: frenkel-smit-2002
    citation: "Frenkel, D., & Smit, B. (2002). Understanding Molecular Simulation: From Algorithms to Applications (2nd ed.). Academic Press."
---

## Concept

Ion transport is one of the first things asked of an electrolyte or a solid conductor: how fast do the ions move? A molecular dynamics trajectory answers it through the **mean squared displacement** (MSD), the average squared distance a particle has travelled after a time lag t.

For diffusive motion the MSD grows linearly with time, and its slope gives the self-diffusion coefficient D.

## Theory

**Einstein relation.** In d dimensions,

```text
MSD(t) = < |r(t0 + t) - r(t0)|² > = 2 · d · D · t        (long times)
```

The average runs over all particles of the species and over every time origin t0 in the trajectory, which is what makes the statistics usable.

**Three regimes.** At very short lags particles fly freely and MSD grows as t² (ballistic). In dense liquids and solids they then rattle in a cage of neighbours and the MSD flattens. Only after that does it become linear. Fitting D outside the linear regime gives a number with no meaning.

**How to check.** Plot MSD against t on log–log axes: the diffusive regime has slope one. The displacement should also exceed a few interatomic distances; an ion that never left its cage has not diffused.

**Statistics.** Long lags have few independent time origins, so the tail of the MSD is noisy. Fit the middle of the curve, and estimate the uncertainty from independent runs or from blocks of one long run.

**Finite size.** In periodic cells the diffusion coefficient depends on the cell size through hydrodynamic interactions. Report the cell size with the value, and test a larger cell when the number matters.

**From D to conductivity.** The Nernst–Einstein relation turns diffusion coefficients into an ionic conductivity under the assumption that ions move independently. Correlated ion motion, common in concentrated electrolytes, makes the true conductivity differ.

## Code

{{example:msd_diffusion.py}}

## Example

The script builds 40 synthetic random walkers that hop one unit of length per unit of time along a random axis. For such a walk D = hop² / (6·dt) = 0.1667 exactly, so the analysis can be checked:

```text
expected D = hop^2 / (6 dt) = 0.1667
lag   10: MSD =     9.92   D = 0.1654
lag   50: MSD =    49.88   D = 0.1663
lag  200: MSD =   201.00   D = 0.1675
```

The MSD is proportional to the lag, and each estimate is within one percent of the known value. A real trajectory will not be this clean: expect a ballistic start, possibly a cage plateau, and noise at long lags.

Try it yourself: lower the number of walkers from 40 to 4 and compare the three estimates. What does that say about averaging over ions in a small cell?
