---
title: "Ab initio molecular dynamics: when it is worth the cost"
summary: "What changes when forces come from electronic structure at every step, what that makes possible, and how to budget a run before submitting it."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain how ab initio molecular dynamics differs from classical molecular dynamics.
  - Decide whether a question needs bond breaking and electronic effects, or longer times and larger cells.
  - Estimate the simulated time a computing budget can reach.
assumptions:
  - Born–Oppenheimer dynamics, with the electrons converged to the ground state at every step.
  - Classical nuclei, so nuclear quantum effects are ignored.
  - The costs per step in the example are illustrative orders of magnitude, not benchmarks.
references:
  - id: car-parrinello-1985
    citation: "Car, R., & Parrinello, M. (1985). Unified approach for molecular dynamics and density-functional theory. Physical Review Letters, 55, 2471–2474."
    doi: "10.1103/PhysRevLett.55.2471"
  - id: marx-hutter-2009
    citation: "Marx, D., & Hutter, J. (2009). Ab Initio Molecular Dynamics: Basic Theory and Advanced Methods. Cambridge University Press."
---

## Concept

Classical molecular dynamics needs a force field: a fixed formula for how atoms interact. That works while bonds stay intact. It fails when the interesting event is chemistry itself, such as a solvent molecule decomposing at a reactive surface.

Ab initio molecular dynamics (AIMD) removes the force field. At every time step an electronic structure calculation, usually DFT, gives the forces on the nuclei. Bonds can break and form because nothing about the bonding was assumed in advance.

The price is cost. Each step is a full electronic structure calculation, so AIMD reaches hundreds of atoms and tens of picoseconds where a force field reaches millions of atoms and microseconds.

## Theory

**Born–Oppenheimer dynamics.** The nuclei move classically on the ground-state energy surface. At each step the electronic problem is solved self-consistently, forces are obtained from the converged density, and the nuclei are advanced with the same integrators as in classical molecular dynamics.

**Car–Parrinello dynamics.** Instead of converging the electrons at every step, the orbitals are given a fictitious mass and propagated alongside the nuclei. It avoids repeated self-consistency at the cost of a smaller time step.

**What it is good for.** Reaction events that happen within picoseconds, local structure such as solvation shells, vibrational spectra, and generating reference data to train cheaper models.

**What it cannot reach.** Processes slower than the affordable simulation time are simply not observed. Seeing no reaction in ten picoseconds does not show that the system is stable. Rare events need barrier calculations, enhanced sampling, or a cheaper model trained on AIMD data.

**Settings that matter.** The time step (about 1 fs, or 0.5 fs with light atoms), the thermostat, the convergence of the electronic steps (loose convergence makes the energy drift), and every DFT setting from the static calculation: functional, cutoff, k-points and dispersion correction.

**Inherited limits.** AIMD is only as good as its functional. Barriers and redox levels carry the errors of the underlying DFT.

## Code

{{example:simulation_budget.py}}

## Example

Suppose one node is available for 48 hours and three ways of computing forces cost, for the same cell, about 30 s, 0.05 s and 0.002 s per step. These numbers are invented to show the orders of magnitude involved. The script reports the reachable simulated time:

```text
AIMD (DFT forces)                     5.8 ps in 48 h
Machine-learned potential          3456.0 ps in 48 h
Classical force field             86400.0 ps in 48 h
```

Under these assumptions AIMD reaches a few picoseconds. That is enough to watch a fast decomposition step at an interface, and far too short to measure a diffusion coefficient in a viscous electrolyte. The choice of method follows from the time scale of the question.

The time step sets how many steps a picosecond costs. Explore how far it can go for the fastest vibration in your system before the energy stops being conserved:

{{widget:md-timestep-lab}}

Try it yourself: how many hours would 50 ps of AIMD need at 30 s per step and a 0.5 fs time step?
