---
title: "Continuum models: solving a diffusion equation"
summary: "From atoms to concentration fields: discretize a diffusion equation, respect the stability limit, and check the solution against what must be conserved."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Write the diffusion equation and its explicit finite-difference update.
  - Apply the stability condition of the explicit scheme.
  - Verify a numerical solution with conservation and a known analytical behaviour.
assumptions:
  - One dimension, constant diffusion coefficient, no reactions and no electric field.
  - Closed boundaries, so no material enters or leaves.
  - Reduced units in the example.
references:
  - id: crank-1975
    citation: "Crank, J. (1975). The Mathematics of Diffusion (2nd ed.). Oxford University Press."
  - id: newman-2004
    citation: "Newman, J., & Thomas-Alyea, K. E. (2004). Electrochemical Systems (3rd ed.). Wiley."
---

## Concept

Atomistic simulations describe nanometres and nanoseconds. A battery electrode is micrometres thick and charges over hours. Continuum models bridge that gap by replacing atoms with fields: concentration, potential, current density.

The simplest field equation is the diffusion equation. It states that material flows from high to low concentration, and that what flows out of one place arrives in the next:

```text
∂c/∂t = D · ∂²c/∂x²
```

The diffusion coefficient D is the link to the atomistic scale: it can come from a mean squared displacement or from hopping barriers.

## Theory

**Discretization.** Divide space into cells of width Δx and time into steps Δt. The explicit update of cell i is

```text
c_i(new) = c_i + (D·Δt / Δx²) · ( c_(i-1) - 2·c_i + c_(i+1) )
```

**Stability.** The explicit scheme is stable only if D·Δt/Δx² ≤ 1/2. Halving Δx forces Δt down by a factor of four. Above the limit the solution oscillates and grows without bound; implicit schemes avoid the limit at the cost of solving a linear system per step.

**Boundary conditions carry the physics.** A closed wall means zero flux. A fixed concentration represents a large reservoir. At an electrode the flux is set by the reaction current, typically through a Butler–Volmer expression.

**Verification.** Before trusting a solver, test it on a case with a known answer. For a closed system the total amount must stay constant. For a narrow initial pulse far from the walls, the variance of the profile must grow as 2·D·t.

**Beyond pure diffusion.** In an electrolyte, ions also migrate in the electric field and are carried by flow, which gives the Nernst–Planck equation. Concentrated electrolytes need concentrated-solution theory. The numerical ideas, discretize, respect stability, verify, stay the same.

## Code

{{example:diffusion_1d.py}}

## Example

All material starts in the middle cell of 201 cells, with D = 1, Δx = 1 and Δt = 0.25:

```text
stability number D dt / dx^2 = 0.25
t =   25.0  total = 1.000000  variance =   50.00  (2 D t = 50.00)
t =  100.0  total = 1.000000  variance =  200.00  (2 D t = 200.00)
```

The total is conserved and the variance matches 2·D·t, so this solver passes both checks on this problem. With Δt = 0.6 the stability number is 0.6 and the solution blows up, which the tests confirm.

Try it yourself: replace one closed wall by a fixed concentration of zero. Which of the two checks no longer applies, and why?
