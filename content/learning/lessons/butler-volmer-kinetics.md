---
title: "Electrode kinetics: the Butler–Volmer equation"
summary: "How current depends on overpotential, the two limits everyone uses, and how the parameters connect to atomistic calculations."
level: intermediate
estimated_minutes: 25
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a current density from an exchange current density and an overpotential.
  - Recognize the linear and Tafel regimes and when each applies.
  - Explain how the exchange current density relates to an activation barrier.
assumptions:
  - A single one-electron charge-transfer step limits the rate.
  - Reactant concentrations at the surface equal their bulk values, so there are no transport limits.
  - Transfer coefficients are constant and sum to one.
references:
  - id: bard-faulkner-2001
    citation: "Bard, A. J., & Faulkner, L. R. (2001). Electrochemical Methods: Fundamentals and Applications (2nd ed.). Wiley."
  - id: newman-2004
    citation: "Newman, J., & Thomas-Alyea, K. E. (2004). Electrochemical Systems (3rd ed.). Wiley."
---

## Concept

At equilibrium an electrode reaction runs forward and backward at the same rate, and no net current flows. The rate of each direction, expressed as a current density, is the **exchange current density** j₀.

Pushing the potential away from equilibrium by an **overpotential** η speeds one direction up and slows the other. The Butler–Volmer equation gives the net current density:

$$
j = j_0 \left[ \exp\left(\frac{\alpha_a F \eta}{R T}\right) - \exp\left(-\frac{\alpha_c F \eta}{R T}\right) \right]
$$

αa and αc are the anodic and cathodic transfer coefficients. They describe how much of the applied potential lowers each barrier.

## Theory

**It is the Arrhenius expression with a tilted barrier.** The potential changes the energy of the electron, which raises one side of the barrier relative to the other. Each exponential is an Arrhenius factor whose barrier has been shifted by a fraction of F·η.

**Linear regime.** For |η| much smaller than R·T/F (about 26 mV at room temperature) the exponentials can be expanded: j ≈ j₀·F·η / (R·T). The interface behaves like a resistor, the charge-transfer resistance.

**Tafel regime.** For |η| larger than roughly 100 mV one exponential dominates, and log j is linear in η. With α = 0.5 at room temperature the slope is 118 mV per decade of current.

**What sets j₀.** The exchange current density contains the activation barrier of the charge-transfer step at equilibrium and the concentrations of the reactants. A barrier from a transition-state calculation can therefore inform j₀, but turning it into a number also needs the prefactor and the surface concentrations.

**Where it stops working.** At high currents, ions cannot reach the surface fast enough and transport limits the rate. Multi-step reactions and surface films change the apparent transfer coefficient. A non-uniform current over a rough surface is one of the ingredients of dendrite growth, which is why this equation appears as the boundary condition of continuum models of plating.

## Code

{{example:butler_volmer.py}}

## Example

With j₀ = 10 A/m² (an illustrative value) and α = 0.5 the script prints:

```text
Tafel slope for alpha = 0.5: 118.3 mV per decade
eta =    5 mV   j =       1.95 A/m^2   linear estimate =     1.95
eta =   25 mV   j =      10.12 A/m^2   linear estimate =     9.73
eta =  100 mV   j =      68.58 A/m^2   linear estimate =    38.92
eta =  200 mV   j =     489.97 A/m^2   linear estimate =    77.84
```

At 5 mV the linear estimate is exact to three digits. At 25 mV it is 4 percent low. At 200 mV it is wrong by a factor of six, and the current grows tenfold for every additional 118 mV.

Try it yourself: set the anodic transfer coefficient to 0.3. Is the curve still symmetric between positive and negative overpotential?
