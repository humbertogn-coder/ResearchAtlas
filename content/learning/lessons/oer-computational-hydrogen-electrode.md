---
title: "Oxygen evolution with the computational hydrogen electrode"
summary: "How adsorption free energies from DFT give a limiting potential and a theoretical overpotential for the oxygen evolution reaction, and why scaling relations set a floor."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Write the four proton–electron transfer steps of the oxygen evolution reaction.
  - Use the computational hydrogen electrode to shift step free energies with potential.
  - Find the limiting potential, the potential-determining step and the overpotential.
  - Explain why the OH*–OOH* scaling relation sets a minimum overpotential.
assumptions:
  - The four-step associative mechanism on a single active site.
  - Only thermodynamics; kinetic barriers of the steps are ignored.
  - Free energies are at 0 V versus RHE and include zero-point and entropy corrections.
  - The adsorption free energies in the example are invented.
references:
  - id: norskov-2004
    citation: "Nørskov, J. K., Rossmeisl, J., Logadottir, A., Lindqvist, L., Kitchin, J. R., Bligaard, T., & Jónsson, H. (2004). Origin of the overpotential for oxygen reduction at a fuel-cell cathode. The Journal of Physical Chemistry B, 108, 17886–17892."
    doi: "10.1021/jp047349j"
  - id: man-2011
    citation: "Man, I. C., Su, H.-Y., Calle-Vallejo, F., Hansen, H. A., Martínez, J. I., Inoglu, N. G., Kitchin, J., Jaramillo, T. F., Nørskov, J. K., & Rossmeisl, J. (2011). Universality in oxygen evolution electrocatalysis on oxide surfaces. ChemCatChem, 3, 1159–1165."
    doi: "10.1002/cctc.201000397"
---

## Concept

Water splitting needs a catalyst for the oxygen evolution reaction (OER) at the anode. The reaction is slow, so real cells run well above the equilibrium potential of 1.23 V. The excess is the overpotential. DFT cannot easily simulate an electrode under potential. The computational hydrogen electrode avoids that problem with a simple bookkeeping trick.

## Theory

**The steps.** In the associative mechanism, four proton–electron pairs are removed one at a time from adsorbed intermediates:

1. * + H₂O → OH* + (H⁺ + e⁻)
2. OH* → O* + (H⁺ + e⁻)
3. O* + H₂O → OOH* + (H⁺ + e⁻)
4. OOH* → * + O₂ + (H⁺ + e⁻)

**The trick.** At 0 V versus the reversible hydrogen electrode (RHE), a proton–electron pair has the same free energy as ½ H₂. Every step can therefore be computed with neutral molecules. At potential U, each step that releases an electron shifts by −eU.

**Bookkeeping.** With adsorption free energies G(OH*), G(O*) and G(OOH*), referenced to H₂O and H₂, the four step free energies are:
- G(OH*)
- G(O*) − G(OH*)
- G(OOH*) − G(O*)
- 4.92 eV − G(OOH*)

They always sum to 4.92 eV, four times 1.23 eV.

**Limiting potential.** The reaction is downhill at every step once eU equals the largest step. That potential is the limiting potential U_L. Its step is the potential-determining step, and the theoretical overpotential is η = U_L − 1.23 V. An ideal catalyst would have four steps of exactly 1.23 eV.

**Scaling relations.** OH* and OOH* both bind through an oxygen atom, so their energies move together. On many surfaces G(OOH*) − G(OH*) ≈ 3.2 eV instead of the ideal 2.46 eV. Steps 2 and 3 then add up to about 3.2 eV, and the larger of the two is at least 1.6 eV. The overpotential cannot fall below about 0.37 V without breaking the relation. Plotting η against G(O*) − G(OH*) gives the familiar volcano.

**What the model leaves out.**
- Kinetic barriers.
- Explicit solvent and fields at the interface.
- The stability of the catalyst at the working potential. Oxides can dissolve or restructure under OER conditions, so compare predictions with measured activity and durability before trusting them.

## Code

{{example:oer_limiting_potential.py}}

## Example

The script evaluates two invented oxide surfaces, then traces the overpotential under the scaling relation:

```text
oxide A: steps = 0.90, 1.50, 1.70, 0.82 eV -> U_L = 1.70 V (step 3), eta = 0.47 V
oxide B: steps = 1.40, 1.90, 1.20, 0.42 eV -> U_L = 1.90 V (step 2), eta = 0.67 V
with G_OOH = G_OH + 3.2 eV:
  G_O - G_OH = 1.2 eV -> eta = 0.77 V
  G_O - G_OH = 1.6 eV -> eta = 0.37 V
  G_O - G_OH = 2.0 eV -> eta = 0.77 V
```

On oxide A, forming OOH* limits the reaction. On oxide B, which binds O* more weakly relative to OH*, the O*-forming step limits it. Doping or straining a surface moves these energies. The descriptor then shows which way to move them.

Explore the same bookkeeping interactively. Move the three adsorption free energies, then turn on the scaling relation and try to bring the overpotential below 0.37 V:

{{widget:oer-lab}}

Try it yourself: change oxide A's G(OOH*) to 3.9 eV. Which step now limits the reaction, and what is the overpotential?
