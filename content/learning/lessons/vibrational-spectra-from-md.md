---
title: "Vibrational spectra from molecular dynamics"
summary: "How the velocity autocorrelation function of a trajectory gives a vibrational density of states, what sets its resolution, and how to compare it with an infrared or Raman spectrum."
level: intermediate
estimated_minutes: 35
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a normalized velocity autocorrelation function.
  - Turn it into a spectrum with a windowed Fourier transform and read the peak positions.
  - Choose a time step and a trajectory length for a target frequency range and resolution.
  - Explain how infrared and Raman spectra differ from the vibrational density of states.
assumptions:
  - Classical nuclei; intensities are not corrected for quantum effects.
  - The trajectory is equilibrated and long compared with the correlation length used.
  - The velocity series in the example is synthetic, built from two known frequencies.
references:
  - id: thomas-2013
    citation: "Thomas, M., Brehm, M., Fligg, R., Vöhringer, P., & Kirchner, B. (2013). Computing vibrational spectra from ab initio molecular dynamics. Physical Chemistry Chemical Physics, 15, 6608–6622."
    doi: "10.1039/C3CP44302G"
  - id: allen-tildesley-2017
    citation: "Allen, M. P., & Tildesley, D. J. (2017). Computer Simulation of Liquids (2nd ed.). Oxford University Press."
---

## Concept

Every trajectory contains its own vibrational spectrum. Atoms oscillate at the frequencies of the bonds and modes they take part in, and those oscillations repeat in the velocities. Correlating the velocities with themselves over time, then taking the Fourier transform, gives the frequencies present: the vibrational density of states.

This links a simulation directly to experiment. Infrared and Raman spectroscopy are among the main ways to identify species at interfaces, such as decomposition products in an interphase. A computed spectrum helps assign the peaks.

## Theory

**Velocity autocorrelation.** C(τ) = ⟨v(t)·v(t+τ)⟩ / ⟨v²⟩ is averaged over time origins t, over atoms and over Cartesian components. It starts at 1 and decays as motions lose memory. Oscillations in it are the vibrations.

**Spectrum.** The Fourier transform of C(τ) gives the vibrational density of states. Multiplying C(τ) by a window that goes smoothly to zero, such as a Hann window, suppresses ripples from cutting the function off.

**Time step and range.** The highest wavenumber a time step can represent is 1/(2c·Δt). This is about 16,700 cm⁻¹ for 1 fs. To describe the motion well, though, the step must be much shorter than the fastest period. An O–H stretch near 3600 cm⁻¹ has a period of about 9 fs, which is why light atoms need steps of 0.5–1 fs.

**Resolution.** Peaks closer together than about 1/(c·τ_max) cannot be separated, where τ_max is the longest correlation time used. That is 33 cm⁻¹ for 1 ps. Longer correlation needs longer trajectories, so resolution costs simulation time. This is the main limit for AIMD.

**Infrared and Raman.** The vibrational density of states shows every mode with a weight set by its mass-weighted motion.
- An infrared spectrum needs the autocorrelation of the dipole moment.
- A Raman spectrum needs the polarizability.

These require dipoles from Wannier centers or charge analysis, or polarizabilities from response calculations. Peaks can appear in the density of states and be absent in a measured spectrum.

**Comparing with experiment.** Computed frequencies carry the errors of the functional and the force field, often a few percent. Compare patterns and shifts between related systems rather than absolute positions. Assign a peak by checking which atoms move at that frequency.

## Code

{{example:vibrational_spectrum.py}}

## Example

The script builds a synthetic velocity series with vibrations at 800 and 1750 cm⁻¹, then recovers them:

```text
time step 1.0 fs -> highest representable wavenumber 16678 cm-1
correlation length 600 fs -> resolution about 56 cm-1
peaks found at: 800 cm-1, 1752 cm-1
```

Both frequencies are recovered within the 4 cm⁻¹ spacing of the output grid, far finer than the 56 cm⁻¹ resolution. That works here because the two peaks are far apart. Two modes 30 cm⁻¹ apart would merge into one peak with this correlation length.

Explore the same trade-off interactively. Move the two vibrations closer together, then lengthen the correlation until they separate again:

{{widget:vibration-spectrum-lab}}

Try it yourself: add a third mode at 1780 cm⁻¹. What correlation length do you need before it separates from the one at 1750 cm⁻¹?
