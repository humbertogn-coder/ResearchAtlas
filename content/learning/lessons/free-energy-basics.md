---
title: "Barriers that simulations rarely cross"
summary: "See why a plain simulation almost never sees a reaction with a barrier, and how holding the system at a series of points along the path and measuring how hard it pushes back rebuilds the whole free-energy profile."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain what a free-energy profile along a reaction coordinate shows.
  - Explain why rare events are out of reach of plain molecular dynamics.
  - Describe in words how constrained simulations and thermodynamic integration rebuild a profile.
assumptions:
  - The profile in the animation is a model double well with the barrier given in units of kT.
  - The waiting-time estimate uses one attempt frequency of 10¹³ per second.
references:
  - id: allen-tildesley-2017
    citation: "Allen, M. P., & Tildesley, D. J. (2017). Computer Simulation of Liquids (2nd ed.). Oxford University Press."
---

## Concept

Many questions about interfaces are questions about barriers. How hard is it for a lithium ion to shed its solvent shell? For a molecule to break on a surface? For a metal atom to dissolve from a catalyst? The answer is a **free-energy profile**: the free energy along a path, the **reaction coordinate**, from reactant to product. The highest point is the barrier.

Try the two strategies:

{{widget:free-energy-landscape}}

- **Wait for a crossing.** The blue ball is the system, shaken by thermal motion. With a small barrier it hops back and forth. Raise the barrier to 8 kT or more and it almost never crosses: a plain simulation would show no reaction at all.
- **Pull window by window.** Now the reaction coordinate is held fixed at a series of points, the **windows**. In each one the simulation measures the average force with which the system pushes back (orange arrow). Adding up force times distance, window after window, rebuilds the whole profile, barrier included (orange dots).

## Theory

**Why waiting fails.** The chance of crossing a barrier ΔF falls as e^(−ΔF/kT). At room temperature kT is 0.026 eV. A barrier of 0.5 eV is about 19 kT; at a typical attempt rate the system crosses once every tens of microseconds. An ab initio simulation reaches tens of picoseconds, a million times too short.

**Holding the coordinate.** In a constrained simulation, the chosen coordinate, for example a distance between two atoms, is kept fixed while everything else moves freely. The system tries to move the coordinate back toward lower free energy, so the constraint has to push. The average of that force is the slope of the profile at that point.

**From slopes to a profile.** If you know the slope at many points, you can add up the small rises and falls between them to rebuild the curve. This is **thermodynamic integration**. More windows capture the shape of the top better; longer sampling in each window reduces the noise. The intermediate lesson does this with real equations and error estimates.

**Other methods, same goal.** Umbrella sampling uses springs instead of rigid constraints; metadynamics gradually fills the wells with bias so the system escapes. All of them trade a long wait for many short, guided simulations.

## Code

The script estimates how long a plain simulation would wait for a crossing, using transition-state theory, and compares it with a 50 ps ab initio run.

{{example:rare_event_times.py}}

## Example

```text
barrier 0.1 eV ( 3.9 kT): one crossing every   4.79 ps =    0.0957 runs of 50 ps
barrier 0.2 eV ( 7.7 kT): one crossing every    229 ps =      4.58 runs of 50 ps
barrier 0.3 eV (11.6 kT): one crossing every     11 ns =       219 runs of 50 ps
barrier 0.5 eV (19.3 kT): one crossing every   25.1 µs =  5.02e+05 runs of 50 ps
barrier 0.8 eV (30.9 kT): one crossing every    2.75 s =   5.5e+10 runs of 50 ps
```

Up to about 0.2 eV, waiting works. Beyond 0.3 eV it is hopeless: these are exactly the barriers that decide desolvation, decomposition and dissolution. That is when constrained simulations become the tool of choice.

Try it: at 330 K instead of 300 K, how much shorter is the wait for a 0.5 eV barrier?
