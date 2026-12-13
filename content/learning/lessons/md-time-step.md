---
title: "Molecular dynamics: the time step"
summary: "Why the integration time step in molecular dynamics is limited by the fastest vibration, and how to check it with energy conservation."
level: introductory
estimated_minutes: 20
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Write down one velocity Verlet step.
  - Relate the largest stable time step to the fastest frequency in the system.
  - Use energy conservation in a constant-energy run to test a time step.
assumptions:
  - Classical nuclei moving on a fixed potential energy surface.
  - Constant-energy (NVE) dynamics with no thermostat.
  - The worked example is a one-dimensional harmonic oscillator in reduced units (m = k = 1).
references:
  - id: verlet-1967
    citation: "Verlet, L. (1967). Computer \"experiments\" on classical fluids. I. Thermodynamical properties of Lennard-Jones molecules. Physical Review, 159, 98–103."
    doi: "10.1103/PhysRev.159.98"
  - id: swope-1982
    citation: "Swope, W. C., Andersen, H. C., Berens, P. H., & Wilson, K. R. (1982). A computer simulation method for the calculation of equilibrium constants for the formation of physical clusters of molecules: Application to small water clusters. The Journal of Chemical Physics, 76, 637–649."
    doi: "10.1063/1.442716"
  - id: ryckaert-1977
    citation: "Ryckaert, J.-P., Ciccotti, G., & Berendsen, H. J. C. (1977). Numerical integration of the cartesian equations of motion of a system with constraints: molecular dynamics of n-alkanes. Journal of Computational Physics, 23, 327–341."
    doi: "10.1016/0021-9991(77)90098-5"
  - id: frenkel-smit-2002
    citation: "Frenkel, D., & Smit, B. (2002). Understanding Molecular Simulation: From Algorithms to Applications (2nd ed.). Academic Press."
---

## Concept

Molecular dynamics moves atoms forward in small steps of time. Each step assumes the forces barely change during the step. If the step is too long for the fastest motion in the system, that assumption fails and the trajectory becomes wrong, or blows up.

The time step is therefore set by the fastest vibration, not by the process you are interested in.

## Theory

**Velocity Verlet.** One step of length Δt updates positions x and velocities v using forces F:

```text
v(t + Δt/2) = v(t) + (Δt / 2m) · F(t)
x(t + Δt)   = x(t) + Δt · v(t + Δt/2)
F(t + Δt)   = force at the new positions
v(t + Δt)   = v(t + Δt/2) + (Δt / 2m) · F(t + Δt)
```

The scheme is time-reversible and symplectic. In practice this means the total energy oscillates around a constant value instead of drifting, with an error proportional to Δt².

**Stability.** For a harmonic vibration with angular frequency ω, velocity Verlet is stable only when ω·Δt < 2. Accuracy requires much less: a common rule of thumb is ten to twenty steps per period of the fastest vibration.

**What that means for molecules.** Bonds to hydrogen vibrate with periods of roughly 10 fs, which is why all-atom simulations commonly use Δt of 0.5 to 1 fs. Constraining those bond lengths, for example with SHAKE, removes the fastest motion and allows about 2 fs.

**The practical test.** Run a short constant-energy simulation and look at the total energy. Bounded fluctuations that shrink by a factor of four when Δt is halved indicate a healthy integrator. A steady drift does not.

## Code

{{example:velocity_verlet.py}}

## Example

For the oscillator with ω = 1 the script prints the largest relative energy error over twenty periods:

```text
dt (units of 1/omega)   max relative energy error over 20 periods
    0.05                 6.250e-04
    0.10                 2.500e-03
    0.20                 1.000e-02
    0.50                 6.250e-02
    1.00                 1.875e-01
    1.90                 9.025e-01
    2.10                 1.841e+32
```

Halving the step from 0.10 to 0.05 divides the error by four, as expected for a second-order method. Just above ω·Δt = 2 the energy grows without bound.

At Δt = 0.10 there are about 63 steps per period and the energy error is 0.25 percent. Whether that is acceptable depends on what you will compute from the trajectory.

Try it yourself: lengthen the run to 200 periods at Δt = 0.10. Does the maximum error grow?
