---
title: "DFT basics"
summary: "What density functional theory replaces, what the Kohn–Sham equations solve, and which numerical settings you must converge before trusting a result."
level: introductory
estimated_minutes: 35
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - State what the Hohenberg–Kohn theorems allow and what they do not provide.
  - Describe the Kohn–Sham construction and the self-consistent loop.
  - Name the main approximations and numerical settings of a plane-wave calculation.
  - Run a simple convergence test and justify the chosen setting.
assumptions:
  - "Born–Oppenheimer approximation: nuclei are treated as fixed while the electrons are solved."
  - Ground-state, non-relativistic theory in Hartree atomic units; spin is omitted from the equations for clarity.
  - The convergence data in this lesson are synthetic and illustrate bookkeeping only.
references:
  - id: hohenberg-kohn-1964
    citation: "Hohenberg, P., & Kohn, W. (1964). Inhomogeneous electron gas. Physical Review, 136, B864–B871."
    doi: "10.1103/PhysRev.136.B864"
  - id: kohn-sham-1965
    citation: "Kohn, W., & Sham, L. J. (1965). Self-consistent equations including exchange and correlation effects. Physical Review, 140, A1133–A1138."
    doi: "10.1103/PhysRev.140.A1133"
  - id: pbe-1996
    citation: "Perdew, J. P., Burke, K., & Ernzerhof, M. (1996). Generalized gradient approximation made simple. Physical Review Letters, 77, 3865–3868."
    doi: "10.1103/PhysRevLett.77.3865"
  - id: sholl-steckel-2009
    citation: "Sholl, D. S., & Steckel, J. A. (2009). Density Functional Theory: A Practical Introduction. Wiley."
---

## Concept

The exact description of N interacting electrons is a wavefunction that depends on 3N coordinates. Storing it, let alone solving for it, becomes impossible beyond a handful of electrons.

Density functional theory (DFT) changes the central quantity. Instead of the wavefunction it works with the **electron density** n(**r**), a function of only three coordinates.

Two results make this legitimate. Hohenberg and Kohn showed that the ground-state density determines the external potential, and therefore every ground-state property, and that the ground-state energy is the minimum of a functional E[n]. Kohn and Sham then gave a practical route: replace the interacting electrons with fictitious non-interacting electrons that have the same density.

The theorems prove that the functional exists. They do not say what it is. Every practical DFT calculation therefore contains an approximation for the part nobody knows exactly, the exchange–correlation energy.

## Theory

**Kohn–Sham equations.** The non-interacting electrons occupy orbitals φᵢ that satisfy

```text
[ -½ ∇² + v_ext(r) + v_H(r) + v_xc(r) ] φᵢ(r) = εᵢ φᵢ(r)

n(r) = Σᵢ |φᵢ(r)|²      (sum over occupied orbitals)
```

`v_ext` is the potential of the nuclei, `v_H` is the classical electrostatic (Hartree) potential of the density, and `v_xc = δE_xc/δn` contains exchange and correlation.

**Self-consistency.** The potentials depend on the density, and the density depends on the orbitals. The equations are solved in a loop: guess a density, build the potentials, solve for the orbitals, compute a new density, mix it with the old one and repeat until the density and energy stop changing.

**Choosing E_xc.** The local density approximation (LDA) uses the density at each point. Generalized gradient approximations (GGA), such as PBE, also use its gradient. Hybrid functionals mix in a fraction of exact exchange at a much higher cost. The choice is a modelling decision and should be reported with every result.

**Numerical settings in a periodic, plane-wave calculation.**

| Setting | What it controls |
|---|---|
| Plane-wave cutoff energy | Size of the basis set for the orbitals |
| k-point mesh | Sampling of the Brillouin zone |
| Pseudopotential or PAW dataset | How core electrons and nuclei are represented |
| Smearing | Occupations near the Fermi level, important for metals |
| SCF and force tolerances | When the loops stop |

None of these is physics. Each must be tightened until the property you care about stops changing, which is a convergence test.

**Known limits.** Semi-local functionals usually underestimate band gaps, miss long-range dispersion unless a correction is added, and suffer from self-interaction error in strongly localized states. A converged number is not automatically a correct one.

## Code

A convergence test is bookkeeping: compute the same quantity at increasing settings, compare each value with the most accurate one, and choose the cheapest setting that is inside your tolerance and stays inside it.

{{example:convergence_check.py}}

## Example

The script uses a **synthetic** cutoff scan for a hypothetical two-atom cell. Differences are taken against the energy at the largest cutoff (600 eV) and divided by the number of atoms.

| Cutoff (eV) | Energy (eV) | Difference per atom (meV) |
|---:|---:|---:|
| 300 | -10.8412 | 24.85 |
| 350 | -10.8731 | 8.90 |
| 400 | -10.8846 | 3.15 |
| 450 | -10.8887 | 1.10 |
| 500 | -10.8902 | 0.35 |
| 550 | -10.8907 | 0.10 |
| 600 | -10.8909 | 0.00 |

With a tolerance of 5 meV per atom the scan is converged from 400 eV. With 1 meV per atom it is converged from 500 eV. The script reports exactly these two answers.

Three things to carry into real work:

1. The tolerance comes from the question. Comparing two phases that differ by a few meV per atom needs a tighter setting than a first structural relaxation.
2. Energy differences often converge faster than total energies, so test the quantity you will report.
3. Record the scan, the tolerance and the chosen value with the project. A setting without its convergence test cannot be reviewed.

Try it yourself: repeat the reasoning for a k-point mesh. What would you use as the reference?
