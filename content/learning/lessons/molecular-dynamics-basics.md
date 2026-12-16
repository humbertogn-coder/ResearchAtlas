---
title: "Molecular dynamics, frame by frame"
summary: "Watch the four-step loop that every molecular dynamics code repeats millions of times, see what changes when the forces come from electrons, and find out why the time step must be so small."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Name the four steps of the molecular dynamics loop.
  - Explain the difference between classical MD and ab initio MD (AIMD) in one sentence.
  - Explain why the time step must be much shorter than the fastest vibration.
  - Explain why AIMD reaches only picoseconds while classical MD reaches nanoseconds.
assumptions:
  - The animation uses Lennard-Jones discs in reduced units; the cost ratio of 1000 is illustrative.
  - The code treats one bond as a harmonic spring.
references:
  - id: marx-hutter-2009
    citation: "Marx, D., & Hutter, J. (2009). Ab Initio Molecular Dynamics: Basic Theory and Advanced Methods. Cambridge University Press."
---

## Concept

Molecular dynamics (MD) makes a movie of atoms. It does not guess the movie: it computes it, one tiny time step at a time, from the forces between atoms and Newton's law.

Watch the loop run, and switch where the forces come from:

{{widget:md-loop}}

1. **Positions.** Start from where every atom is.
2. **Forces.** Work out the force on every atom (orange arrows).
3. **Velocities.** Forces change the velocities: F = m a.
4. **Move.** Move every atom a tiny step Δt, and go back to step 1.

The plot shows the total energy. In a good simulation it stays flat, because nothing adds or removes energy. Drag the time step up to 0.02 or more and watch it drift, then blow up.

## Theory

**Where the forces come from.** This is the only difference between the two kinds of MD:
- In **classical MD**, forces come from a *force field*, a formula fitted in advance. It is fast, so simulations can reach nanoseconds and millions of atoms. But bonds usually cannot break.
- In **ab initio MD (AIMD)**, forces come from solving for the electrons at every step, usually with density functional theory. Bonds can form and break, and charge can move. That is why AIMD is used to watch an electrolyte decompose on a lithium surface. The price is roughly a thousand times more computing per step, so AIMD usually reaches only tens of picoseconds and a few hundred atoms.

**Why the time step is tiny.** The loop assumes that forces barely change during one step. The fastest motion in most systems is a bond to hydrogen vibrating, with a period of about 9 femtoseconds (fs). To follow it, a step must be a small fraction of that period: 0.5 to 1 fs is typical. Take steps that are too big and the atoms overshoot, the energy drifts, and the simulation explodes.

**What a time step costs.** One nanosecond at 1 fs per step is a million steps. In classical MD that is routine. In AIMD, where each step may take tens of seconds, it is far out of reach, which is why AIMD studies focus on the first, fast events at an interface.

## Code

The script runs the loop on a single O–H bond, treated as a spring, and reports how far the energy wanders for several time steps.

{{example:md_loop_basics.py}}

## Example

```text
O-H period: 9.0 fs
dt = 0.25 fs (36.1 steps per period): largest energy error 0.8%
dt = 0.50 fs (18.0 steps per period): largest energy error 3.0%
dt = 1.00 fs ( 9.0 steps per period): largest energy error 12.1%
dt = 2.00 fs ( 4.5 steps per period): largest energy error 48.6%
dt = 3.00 fs ( 3.0 steps per period): blows up
```

With 18 or more steps per period, the energy stays within a few percent. With fewer than about three steps per period, the integrator becomes unstable. Simulations with hydrogen therefore use 0.5 fs, or replace hydrogen with the heavier deuterium so that 1 fs is safe.

Try it: change the wavenumber to 400 cm⁻¹, typical of a Li–O vibration. How large can the time step be now?
