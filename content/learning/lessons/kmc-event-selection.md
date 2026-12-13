---
title: "kMC event selection"
summary: "How a rejection-free kinetic Monte Carlo step picks the next event in proportion to its rate and advances the clock by an exponentially distributed time."
level: introductory
estimated_minutes: 30
widget: kmc-event-selection
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain what kinetic Monte Carlo simulates and what it leaves out.
  - Select an event with probability proportional to its rate.
  - Draw the time increment for a step and say why it is exponential.
  - Name the assumptions that must hold for the simulated time to be meaningful.
assumptions:
  - The system moves between discrete states and stays in each long enough to lose memory of how it arrived (Markov assumption).
  - Every relevant escape event of the current state is in the list, each with a known rate.
  - Rates stay constant while the system remains in a state.
  - Random numbers are independent and uniform; u1 is in [0, 1) and u2 in (0, 1].
references:
  - id: bortz-kalos-lebowitz-1975
    citation: "Bortz, A. B., Kalos, M. H., & Lebowitz, J. L. (1975). A new algorithm for Monte Carlo simulation of Ising spin systems. Journal of Computational Physics, 17, 10–18."
    doi: "10.1016/0021-9991(75)90060-1"
  - id: gillespie-1976
    citation: "Gillespie, D. T. (1976). A general method for numerically simulating the stochastic time evolution of coupled chemical reactions. Journal of Computational Physics, 22, 403–434."
    doi: "10.1016/0021-9991(76)90041-3"
  - id: fichthorn-weinberg-1991
    citation: "Fichthorn, K. A., & Weinberg, W. H. (1991). Theoretical foundations of dynamical Monte Carlo simulations. The Journal of Chemical Physics, 95, 1090–1096."
    doi: "10.1063/1.461138"
  - id: voter-2007
    citation: "Voter, A. F. (2007). Introduction to the kinetic Monte Carlo method. In K. E. Sickafus, E. A. Kotomin, & B. P. Uberuaga (Eds.), Radiation Effects in Solids (pp. 1–23). Springer."
---

## Concept

Molecular dynamics follows every vibration, so it spends almost all of its time watching atoms rattle in place between rare events. Kinetic Monte Carlo (kMC) skips the rattling. It treats the system as a sequence of states connected by events, each with a rate, and jumps directly from one state to the next.

One step of the rejection-free algorithm answers two questions:

1. **Which event happens next?** Each event is chosen with probability proportional to its rate.
2. **How long did the system wait?** The waiting time is drawn from an exponential distribution set by the total rate.

Every step executes an event, so no computer time is lost on rejected moves. The price is that the list of events and their rates must be known in advance.

## Theory

Suppose the current state has N possible events with rates r₁ … r_N and total rate

```text
R = r₁ + r₂ + … + r_N
```

**Selecting the event.** Lay the rates end to end on a line of length R. Draw a uniform random number u₁ in [0, 1) and find where u₁·R falls:

```text
choose the smallest i such that  r₁ + … + rᵢ  >  u₁ · R
```

Event i occupies a segment of length rᵢ, so it is selected with probability rᵢ / R. An event with zero rate has a segment of zero length and is never chosen.

**Advancing the clock.** If each event is an independent Poisson process, the time until the first of them fires is exponentially distributed with mean 1/R. Draw a second uniform number u₂ in (0, 1] and set

```text
Δt = -ln(u₂) / R
```

The time step does not depend on which event was selected. A state with one very fast event has short steps even when a slow event happens to be chosen.

**Cost.** A linear scan over the cumulative sum costs O(N) per step. Keeping the partial sums in a binary tree lowers selection and update to O(log N), which matters when a lattice has many sites.

**What can go wrong.** A missing event makes the system stay too long in a state and removes a pathway entirely. A wrong rate shifts every probability, because each one is divided by R. If states are connected by very fast back-and-forth events, the simulation spends its steps flickering between them, which is known as the low-barrier problem.

## Code

{{example:kmc_event_selection.py}}

## Example

Take three events with rates 3, 1 and 6 s⁻¹. The total rate is R = 10 s⁻¹ and the cumulative sums are 3, 4 and 10.

| Event | Rate (s⁻¹) | Probability | Segment of u₁·R |
|---|---:|---:|---|
| 0 | 3 | 0.30 | 0 to 3 |
| 1 | 1 | 0.10 | 3 to 4 |
| 2 | 6 | 0.60 | 4 to 10 |

Draw u₁ = 0.35. Then u₁·R = 3.5, which lies in the second segment, so event 1 is selected even though it is the least likely.

Draw u₂ = 0.5. Then Δt = −ln(0.5) / 10 ≈ 0.0693 s.

Over many steps the selection frequencies approach 0.30, 0.10 and 0.60, and the mean time step approaches 1/R = 0.1 s. Running the script for 100 000 steps with a fixed seed gives frequencies within about 0.001 of those values.

Use the widget below to step through the algorithm with your own rates and watch the observed frequencies converge.

Try it yourself: replace the rates by Arrhenius rates for barriers of 0.40, 0.45 and 0.50 eV at 300 K with the same prefactor. Which event dominates, and by how much?
