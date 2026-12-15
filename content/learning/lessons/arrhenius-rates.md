---
title: "Arrhenius rates"
summary: "How a barrier and a temperature set the rate of a thermally activated process, and why small errors in the barrier become large errors in the rate."
level: introductory
estimated_minutes: 20
widget: arrhenius-rate
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a rate constant from a prefactor, a barrier and a temperature.
  - Read an Arrhenius plot and extract the barrier from its slope.
  - Estimate how an error in the barrier propagates to the rate.
  - List the conditions under which the Arrhenius form stops being reliable.
assumptions:
  - A single rate-limiting barrier with a temperature-independent prefactor.
  - Classical barrier crossing with no tunnelling or recrossing corrections.
  - Energies in eV, temperatures in K, rates in 1/s, with kB = 8.617333262e-5 eV/K.
references:
  - id: arrhenius-1889
    citation: "Arrhenius, S. (1889). Über die Reaktionsgeschwindigkeit bei der Inversion von Rohrzucker durch Säuren. Zeitschrift für Physikalische Chemie, 4, 226–248."
  - id: eyring-1935
    citation: "Eyring, H. (1935). The activated complex in chemical reactions. The Journal of Chemical Physics, 3, 107–115."
    doi: "10.1063/1.1749604"
  - id: vineyard-1957
    citation: "Vineyard, G. H. (1957). Frequency factors and isotope effects in solid state rate processes. Journal of Physics and Chemistry of Solids, 3, 121–127."
    doi: "10.1016/0022-3697(57)90059-8"
  - id: hanggi-1990
    citation: "Hänggi, P., Talkner, P., & Borkovec, M. (1990). Reaction-rate theory: fifty years after Kramers. Reviews of Modern Physics, 62, 251–341."
    doi: "10.1103/RevModPhys.62.251"
---

## Concept

Many processes in materials and chemistry happen only when thermal motion carries the system over an energy barrier: an atom hopping to a neighbouring site, a bond breaking, a molecule desorbing from a surface.

The Arrhenius expression gives the rate constant of such a process:

$$
k = A \exp\left(-\frac{E_a}{k_B T}\right)
$$

$E_a$ is the activation energy (the barrier), $T$ the absolute temperature, $k_B$ the Boltzmann constant and $A$ the prefactor, often read as an attempt frequency. The exponential is the fraction of attempts that have enough energy to cross.

## Theory

**Where the form comes from.** Arrhenius proposed it empirically. Transition state theory later gave it a microscopic meaning: the rate is the equilibrium flux through the dividing surface at the top of the barrier. In the harmonic approximation for solids, the prefactor becomes a ratio of vibrational frequencies at the minimum and at the saddle point. For atomic hops it is typically of the order of 10¹² to 10¹³ s⁻¹.

**The Arrhenius plot.** Taking the logarithm gives a straight line:

$$
\ln k = \ln A - \frac{E_a}{k_B}\,\frac{1}{T}
$$

Plot ln k against 1/T: the slope is −Ea/kB and the intercept is ln A. Curvature in that plot means one of the assumptions has failed.

**Sensitivity to the barrier.** Because the barrier sits in an exponent, the rate is extremely sensitive to it. At 300 K, kB·T is about 0.0259 eV, so changing Ea by kB·T·ln 10 ≈ 0.060 eV changes the rate by a factor of ten. A computed barrier with an uncertainty of 0.1 eV therefore leaves the room-temperature rate uncertain by roughly a factor of fifty. Report barriers together with their uncertainty.

**When it breaks down.**

- Light atoms at low temperature can tunnel through the barrier.
- The prefactor may depend on temperature.
- An observed rate may combine several elementary steps with different barriers.
- Solvent or lattice friction can cause recrossing, which lowers the rate below the transition-state estimate.

## Code

{{example:arrhenius.py}}

## Example

Take a hop with A = 1.0 × 10¹³ s⁻¹ and Ea = 0.50 eV. Running the script prints:

```text
T = 300.0 K   k = 3.984e+04 1/s
T = 350.0 K   k = 6.314e+05 1/s
T = 400.0 K   k = 5.015e+06 1/s
```

Check the first line by hand: Ea/(kB·T) = 0.50 / (8.617 × 10⁻⁵ × 300) ≈ 19.34, and 10¹³ × exp(−19.34) ≈ 4.0 × 10⁴ s⁻¹.

Raising the temperature by 100 K increases the rate by more than a factor of one hundred. The mean waiting time between hops, 1/k, drops from about 25 µs to about 0.2 µs.

Use the widget below to change the barrier by 0.06 eV at 300 K and confirm the factor of ten.

Try it yourself: two measurements give k = 2.0 × 10³ s⁻¹ at 300 K and k = 9.0 × 10⁴ s⁻¹ at 360 K. Use `barrier_from_two_rates` to estimate the barrier.
