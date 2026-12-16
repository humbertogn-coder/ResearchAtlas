---
title: "From a vibrating bond to a peak"
summary: "Watch a bond vibrate, see its length traced over time, and see how a spectrum turns that wiggle into a peak whose position tells you which bond it is."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain what a peak in a vibrational spectrum stands for.
  - Predict how a peak moves when a bond gets stiffer or an atom gets heavier.
  - Explain why simulated spectra are used to identify species seen in experiments.
assumptions:
  - Each bond is treated as a harmonic spring with a fixed force constant.
  - Peak widths in the animation are illustrative.
references:
  - id: thomas-2013
    citation: "Thomas, M., Brehm, M., Fligg, R., Vöhringer, P., & Kirchner, B. (2013). Computing vibrational spectra from ab initio molecular dynamics. Physical Chemistry Chemical Physics, 15, 6608–6622."
    doi: "10.1039/C3CP44302G"
---

## Concept

Every chemical bond vibrates, a little like two balls joined by a spring. Infrared and Raman spectrometers measure the frequencies of those vibrations. A simulation can compute the same thing, and comparing the two is one of the most direct ways to check that a simulation describes what the experiment sees.

Play with one bond:

{{widget:vibration-spectrum}}

- On the left, an O–H bond vibrates, slowed down about ten trillion times so you can see it.
- Top right, its length is traced over time: a regular wave.
- Bottom right, the **spectrum** answers one question: which frequencies are in that wave? One vibration gives one peak.

Switch H for D (deuterium, twice as heavy) and the peak moves down. Make the bond stiffer and it moves up. Tick *Add a slower vibration*: the trace looks messy, but the spectrum separates the two vibrations cleanly.

## Theory

**Stiffness and mass.** A spring vibrates faster when it is stiffer and slower when the masses are heavier. For a bond, the frequency is usually given as a wavenumber, in cm⁻¹:

$$
\tilde\nu = \frac{1}{2\pi c}\sqrt{\frac{k}{\mu}}
$$

where k is the stiffness of the bond and μ = m₁m₂/(m₁+m₂) is the reduced mass of the two atoms.

**Fingerprints.** Each kind of bond has a typical range: O–H stretches near 3700 cm⁻¹, C=O near 1700–1800 cm⁻¹, bonds of heavier atoms at a few hundred. A peak's position says which bonds are present, and small shifts say what surrounds them, for example whether a carbonyl oxygen is bound to a lithium ion.

**From a simulation to a spectrum.** A molecular dynamics trajectory contains all the vibrations of all the atoms at once. A mathematical tool, the Fourier transform, sorts that motion by frequency, just as the spectrum panel does for one bond. The intermediate lesson does this with the velocity autocorrelation function of a trajectory, and shows how the length of the simulation limits how sharp the peaks can be.

**Why isotopes help.** Replacing H by D changes the mass but not the chemistry. A peak that moves by the expected ratio, about 1.37 for O–H, must belong to a bond with that hydrogen. Simulations and experiments both use this trick to assign peaks.

## Code

The script computes the harmonic wavenumber of a few bonds from their stiffness and masses.

{{example:bond_frequency.py}}

## Example

```text
O-H: k =  760 N/m, mu = 0.948 amu ->   3688 cm^-1
O-D: k =  760 N/m, mu = 1.789 amu ->   2685 cm^-1
C=O: k = 1200 N/m, mu = 6.861 amu ->   1723 cm^-1
C-O: k =  500 N/m, mu = 6.861 amu ->   1112 cm^-1
O-H / O-D ratio: 1.373
```

The same stiffness gives 3688 cm⁻¹ with hydrogen and 2685 cm⁻¹ with deuterium. A double bond (C=O) is stiffer than a single one (C–O), so its peak is higher. Real bonds are not perfect springs, so measured values differ somewhat, but the trends hold.

Try it: what force constant would put a C=O peak at 1650 cm⁻¹, as can happen when its oxygen binds a lithium ion?
