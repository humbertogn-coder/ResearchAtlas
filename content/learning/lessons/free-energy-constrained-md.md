---
title: "Free-energy barriers from constrained molecular dynamics"
summary: "How to choose a reaction coordinate, run a series of constrained simulations, turn the mean constraint force into a free-energy profile by thermodynamic integration, and attach an honest error bar to the barrier."
level: intermediate
estimated_minutes: 40
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Define a potential of mean force and the free energy along a constrained coordinate.
  - Set up a series of constrained windows along a reaction coordinate.
  - Integrate mean forces into a profile with the trapezoid rule.
  - Estimate the error of each window by block averaging, and propagate it to the barrier.
  - List the checks that make a computed barrier trustworthy.
assumptions:
  - The reaction coordinate describes the process well; hidden slow motions are discussed but not modeled.
  - Windows are sampled independently, so their errors are uncorrelated.
  - The force data in the example are synthetic, generated around a known profile.
references:
  - id: carter-1989
    citation: "Carter, E. A., Ciccotti, G., Hynes, J. T., & Kapral, R. (1989). Constrained reaction coordinate dynamics for the simulation of rare events. Chemical Physics Letters, 156, 472–477."
    doi: "10.1016/S0009-2614(89)87314-2"
  - id: sprik-ciccotti-1998
    citation: "Sprik, M., & Ciccotti, G. (1998). Free energy from constrained molecular dynamics. The Journal of Chemical Physics, 109, 7737–7744."
    doi: "10.1063/1.477419"
  - id: allen-tildesley-2017
    citation: "Allen, M. P., & Tildesley, D. J. (2017). Computer Simulation of Liquids (2nd ed.). Oxford University Press."
---

## Concept

Many interface processes have barriers of a few tenths of an electronvolt: a lithium ion leaving its solvent shell to enter an interphase, a bond breaking in a molecule on a surface, a metal atom dissolving from a catalyst. A plain ab initio simulation of tens of picoseconds will almost never cross them. Constrained molecular dynamics replaces the wait by a series of simulations in which a chosen **reaction coordinate** ξ is held at fixed values, the **windows**. In each window, the average force needed to hold the coordinate is the slope of the free energy at that point. Integrating the slopes gives the whole profile.

Explore how the number of windows and the noise in each one affect the result:

{{widget:free-energy-lab}}

## Theory

**What is being computed.** The free energy along ξ is

$$
A(\xi) = -k_B T \ln P(\xi) + \text{const},
$$

where P(ξ) is the probability of finding the system at ξ. Its derivative is minus the mean force along ξ.

**The constraint force.** Holding ξ fixed during the dynamics (with SHAKE or RATTLE) requires a constraint force, given by a Lagrange multiplier λ at every step. In the blue-moon ensemble, the mean force is obtained from a weighted average of λ, with corrections that depend on how ξ is defined (Carter et al. 1989; Sprik and Ciccotti 1998). For a simple distance between two atoms the weighting factor is constant, and the time average of the constraint force gives dA/dξ directly.

**Two profiles that are easy to confuse.** For a distance r, the free energy A(r) of the constrained coordinate and the radial potential of mean force w(r), the one related to g(r), differ by an entropic term: w(r) = A(r) + 2k_BT ln r. The term changes the shape of the profile, so always state which one you report.

**Thermodynamic integration.** With windows at ξ₀ < ξ₁ < … < ξₙ and mean forces fᵢ,

$$
A(\xi_k) - A(\xi_0) = -\sum_{i=1}^{k} \frac{\xi_i - \xi_{i-1}}{2}\,(f_i + f_{i-1}).
$$

**Errors.** The force in one window is strongly correlated from step to step, so the naive standard error, σ/√N, is far too small. Split the series into blocks longer than the correlation time and use the scatter of the block means instead. A(ξₖ) is a weighted sum of the window forces (weight Δξ/2 at the two ends, Δξ inside), so its variance is the sum of the squared weights times the squared window errors. Errors therefore accumulate along the path.

**Choosing the coordinate and the windows.**
- The coordinate must separate reactant, transition state and product. A distance often works for dissociation or desolvation; a coordination number can describe a shell change.
- Space windows by 0.1–0.2 Å in a distance, closer near the top, where the force changes fastest.
- In each window, discard an equilibration part, then sample several picoseconds. Check convergence by comparing the first and second halves.
- Watch for **hidden barriers**: a slow motion that the coordinate does not describe, such as a solvent molecule that has to leave first. A profile that depends on the direction of the scan is a warning sign.

**A recipe for an ab initio run.** Start each window from the end of the previous one. In VASP, for example, constraints are defined in an ICONST file, and the blue-moon quantities can be written out at every step (the LBLUEOUT tag); other codes have equivalent options. Check the manual of the version you use, since names and output formats change. Save the constraint force for every step, not just its average, so that block errors can be computed afterwards.

## Code

The script generates a correlated force series for each of eleven windows around a known profile, estimates each mean force and its block error, and integrates them.

{{example:thermodynamic_integration.py}}

## Example

```text
window 2.0 A: mean force +0.014 eV/A, naive error 0.013, block error 0.092
window 3.0 A: mean force -0.011 eV/A, naive error 0.012, block error 0.045
barrier 0.470 +/- 0.032 eV at 3.0 A (exact 0.450 eV at 3.0 A)
end point +0.016 +/- 0.046 eV (exact 0.000 eV)
```

The naive errors are four to seven times smaller than the block errors: with correlated data they would make the result look far more precise than it is. With block errors, the barrier (0.470 ± 0.032 eV) and the end point agree with the exact values within their uncertainty.

Try it yourself: halve the number of samples per window. How much does the error of the barrier grow, and is that what 1/√N predicts?
