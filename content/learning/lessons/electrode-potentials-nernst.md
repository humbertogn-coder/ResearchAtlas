---
title: "Electrode potentials and the Nernst equation"
summary: "How the potential of an electrode depends on composition, and what a computed voltage does and does not include."
level: introductory
estimated_minutes: 25
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Relate a reaction free energy to a cell voltage.
  - Use the Nernst equation to shift a potential with concentration.
  - State the reference electrode whenever a potential is reported.
assumptions:
  - "Equilibrium: no net current flows."
  - Activities are approximated by concentrations relative to 1 mol/L, which fails in concentrated electrolytes.
  - Reduction written as Ox + n e⁻ → Red, with the reaction quotient Q = a(Red) / a(Ox).
references:
  - id: bard-faulkner-2001
    citation: "Bard, A. J., & Faulkner, L. R. (2001). Electrochemical Methods: Fundamentals and Applications (2nd ed.). Wiley."
  - id: newman-2004
    citation: "Newman, J., & Thomas-Alyea, K. E. (2004). Electrochemical Systems (3rd ed.). Wiley."
---

## Concept

A battery turns a chemical reaction into electrical work. The voltage is the free energy of the reaction per unit of charge transferred:

```text
ΔG = -n · F · E
```

n is the number of electrons and F the Faraday constant. A reaction that releases 1 eV of free energy per electron gives a cell of 1 V. This is why total energies from electronic structure calculations can be turned into voltages.

Potentials are always differences. A single electrode has a potential only **relative to a reference**, for example Li/Li⁺ in battery work. A value quoted without its reference cannot be used.

## Theory

**Nernst equation.** The standard potential E⁰ applies when every species has unit activity. Away from that,

```text
E = E⁰ - (R·T / n·F) · ln Q
```

At 298.15 K the factor R·T/F is 25.7 mV, so one decade in Q shifts a one-electron potential by 59.2 mV.

**Why it matters in simulations.** A computed reaction energy corresponds to a specific composition. Changing the salt concentration, the state of charge or the solvent changes the activities and therefore the potential. Comparing a calculation with a measurement means matching these conditions.

**Stability window.** An electrolyte component is reduced when the electrode potential falls below its reduction potential, and oxidized above its oxidation potential. Lithium metal sits at 0 V on its own scale, below the reduction potential of most organic solvents, which is why a passivating layer forms on it.

**From calculation to voltage.** The usual route computes the free energy change of the reduction in solution (electronic energy, thermal corrections, solvation model) and converts it to a potential on an absolute scale, then to the chosen reference. Each step adds an error of the order of 0.1 V or more. Trends across a family of molecules are more reliable than absolute values.

## Code

{{example:nernst.py}}

## Example

For metal deposition M⁺ + e⁻ → M with the metal at unit activity, Q = 1 / a(M⁺). The script prints:

```text
RT/F at 298.15 K = 25.69 mV
slope per decade, n = 1: 59.2 mV
ion concentration  1.00 mol/L -> E - E0 =    +0.0 mV
ion concentration  0.10 mol/L -> E - E0 =   -59.2 mV
ion concentration  0.01 mol/L -> E - E0 =  -118.3 mV
```

Diluting the ion a hundredfold lowers the deposition potential by 118 mV. Near an electrode where ions are being consumed faster than they arrive, the local concentration drops and the local potential shifts in the same way. This is the origin of concentration overpotential.

Try it yourself: repeat the calculation for a two-electron couple. Which line of the output changes, and by what factor?
