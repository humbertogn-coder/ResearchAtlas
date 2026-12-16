---
title: "Four steps from water to oxygen"
summary: "Watch one catalytic site turn water into oxygen in four proton–electron steps, and find the potential at which every step finally runs downhill."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe the four steps of the oxygen evolution reaction on a surface site.
  - Explain how an applied potential tilts a free-energy diagram.
  - Explain what the limiting step and the overpotential are.
  - Say why an ideal catalyst would have four equal steps.
assumptions:
  - Each step transfers one proton and one electron, as in the computational hydrogen electrode.
  - The free energies belong to a synthetic oxide; kinetic barriers are ignored.
references:
  - id: man-2011
    citation: "Man, I. C., Su, H.-Y., Calle-Vallejo, F., Hansen, H. A., Martínez, J. I., Inoglu, N. G., Kitchin, J., Jaramillo, T. F., Nørskov, J. K., & Rossmeisl, J. (2011). Universality in oxygen evolution electrocatalysis on oxide surfaces. ChemCatChem, 3, 1159–1165."
    doi: "10.1002/cctc.201000397"
---

## Concept

Splitting water into hydrogen and oxygen stores electricity as fuel. The hard half is making oxygen: the **oxygen evolution reaction** (OER). On a catalyst surface it happens at one site, in four steps. Each step removes one proton (H⁺) and one electron:

1. H₂O → OH* (the * marks a species bound to the site)
2. OH* → O*
3. O* → OOH* (a second water molecule joins)
4. OOH* → O₂, which leaves and frees the site

Move the applied potential and watch:

{{widget:oer-staircase}}

On the right, the five states are drawn by free energy. At a low potential some steps go uphill (red dashed line), and the site gets stuck there. Raise the potential: every step tilts down by the same amount. When the last uphill step becomes downhill, oxygen bubbles away.

## Theory

**Why potential tilts the staircase.** Each step hands one electron to the electrode. Raising the electrode potential by 1 V makes each handed-over electron worth 1 eV more, so every step drops by 1 eV. After four steps the total drop is 4 eV per volt.

**The ideal and the real.** The whole reaction needs 4.92 eV, which is 4 × 1.23 eV, so the equilibrium potential is 1.23 V. A perfect catalyst would split those 4.92 eV into four equal steps of 1.23 eV, and work at exactly 1.23 V. Real surfaces have unequal steps.

**The limiting step.** The largest step decides everything. Its size, in eV, is the potential needed for the whole staircase to run downhill: the **limiting potential** U_L. The extra potential beyond 1.23 V is the **overpotential**, η = U_L − 1.23 V, and it is energy wasted as heat.

**What computations add.** Density functional theory gives the free energy of OH*, O* and OOH* on a candidate surface. From those three numbers the staircase, U_L and η follow directly, which makes it possible to screen many materials before anyone makes them. Calculations also look at what this simple picture leaves out: barriers, the solvent, and whether the catalyst itself dissolves at these potentials.

## Code

The script lists which steps are uphill at three potentials and finds the limiting potential.

{{example:oer_downhill.py}}

## Example

```text
U = 0.00 V: uphill steps: H2O + * -> OH* (+0.90 eV), OH* -> O* (+1.50 eV), O* -> OOH* (+1.70 eV), OOH* -> O2 + * (+0.82 eV)
U = 1.23 V: uphill steps: OH* -> O* (+0.27 eV), O* -> OOH* (+0.47 eV)
U = 1.70 V: uphill steps: none
limiting potential 1.70 V, overpotential 0.47 V
```

At the equilibrium potential, two steps are still uphill. Only at 1.70 V, the size of the largest step (O* → OOH*), does the whole cycle run. This catalyst wastes 0.47 V.

Try it: lower the free energy of OOH* to 3.90 eV. Which step limits now, and what is the overpotential?
