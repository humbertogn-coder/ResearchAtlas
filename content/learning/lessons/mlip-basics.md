---
title: "Machine-learned interatomic potentials: fit, then validate"
summary: "What a machine-learned potential learns from electronic structure data, how its errors are measured, and why a low test error is not enough."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe the ingredients of a machine-learned interatomic potential.
  - Compute energy errors per atom and explain why forces are reported separately.
  - Explain extrapolation and how active learning addresses it.
assumptions:
  - The reference data come from one consistent level of theory.
  - The total energy is modelled as a sum of atomic contributions that depend on a local environment.
  - The energies in the example are synthetic.
references:
  - id: behler-parrinello-2007
    citation: "Behler, J., & Parrinello, M. (2007). Generalized neural-network representation of high-dimensional potential-energy surfaces. Physical Review Letters, 98, 146401."
    doi: "10.1103/PhysRevLett.98.146401"
  - id: bartok-2010
    citation: "Bartók, A. P., Payne, M. C., Kondor, R., & Csányi, G. (2010). Gaussian approximation potentials: The accuracy of quantum mechanics, without the electrons. Physical Review Letters, 104, 136403."
    doi: "10.1103/PhysRevLett.104.136403"
---

## Concept

Ab initio molecular dynamics is accurate and slow. Classical force fields are fast and limited by their fixed functional form. A machine-learned interatomic potential (MLIP) sits between them: a flexible model is trained to reproduce the energies and forces of electronic structure calculations, then used to run much longer and larger simulations.

The model is an interpolator. It is reliable for atomic environments that resemble its training data, and nowhere else.

## Theory

**Ingredients.**

1. **Reference data**: structures with energies, forces and often stresses from DFT, all at the same settings.
2. **Descriptor**: a representation of each atom's neighbourhood within a cutoff that does not change under rotation, translation or exchange of identical atoms.
3. **Regressor**: a neural network, a kernel method or a linear model that maps descriptors to atomic energies. Forces follow by differentiation, so energy is conserved.

**Measuring error.** Errors are reported on structures the model has not seen. Energies are compared per atom, because total energies grow with system size. Forces are reported separately: there are many more of them, and dynamics depends on them directly. The mean absolute error (MAE) is the average miss; the root mean squared error (RMSE) weighs large misses more, so RMSE much larger than MAE signals outliers.

**Why a low test error is not enough.** If test structures come from the same trajectories as the training set, the test only measures interpolation. During a long simulation the system can wander into environments the model never saw, where it fails silently. Validate on what you intend to compute: radial distribution functions, diffusion coefficients, barriers, against direct calculations.

**Active learning.** Run the model, detect uncertain configurations (for example by disagreement within a committee of models), compute them with DFT, add them to the training set and refit. Repeat until the simulation stays inside the trusted region.

**Limits.** The cutoff removes long-range electrostatics unless it is added explicitly, which matters for ionic systems and interfaces. The model inherits every error of its reference method.

## Code

{{example:mlip_errors.py}}

## Example

Five **synthetic** test structures of 64 to 128 atoms, with reference and predicted total energies. The script divides by the number of atoms and prints:

```text
energy MAE  = 1.28 meV/atom
energy RMSE = 1.34 meV/atom
```

MAE and RMSE are close, so no single structure dominates the error. An error of about one meV per atom looks small, but for a 128-atom cell it is more than 0.1 eV in total energy, which is comparable to a diffusion barrier. Whether the model is good enough depends on the property, and has to be tested on that property.

Try it yourself: change the last predicted energy to -619.75 eV. How do MAE and RMSE move, and what does the gap between them tell you?
