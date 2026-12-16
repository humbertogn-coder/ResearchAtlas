---
title: "How the SEI forms and why it keeps growing"
summary: "Why electrolytes decompose on a low-potential anode, why the product layer should stop its own growth, and two estimates that show why it often does not."
level: intermediate
estimated_minutes: 35
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Explain when an electrolyte component is reduced at an anode.
  - Describe what makes an interphase passivating, and what it must still let through.
  - Estimate how fast electron tunneling falls off with film thickness.
  - Tell diffusion-limited growth from reaction-limited growth in thickness data.
assumptions:
  - The film is treated as a uniform rectangular barrier for electrons, with one barrier height.
  - Growth laws assume one rate-limiting process over the whole time range.
  - Thickness data in the example are synthetic and illustrate the fit only.
references:
  - id: peled-1979
    citation: "Peled, E. (1979). The electrochemical behavior of alkali and alkaline earth metals in nonaqueous battery systems: the solid electrolyte interphase model. Journal of The Electrochemical Society, 126, 2047–2051."
    doi: "10.1149/1.2128859"
  - id: pinson-bazant-2013
    citation: "Pinson, M. B., & Bazant, M. Z. (2013). Theory of SEI formation in rechargeable batteries: capacity fade, accelerated aging and lifetime prediction. Journal of The Electrochemical Society, 160, A243–A250."
    doi: "10.1149/2.044302jes"
---

## Concept

A lithium metal or graphite anode works at potentials where most electrolytes are not stable. Solvent molecules, salt anions and additives take electrons from the anode and decompose. Their solid products stay on the surface. This layer is the solid electrolyte interphase (SEI).

A good SEI is a paradox. It must let lithium ions through, or the battery stops working. It must block electrons, or the electrolyte keeps decomposing. When it does both, it protects the cell. When it lets some electrons through, or cracks, it keeps growing. Every new layer consumes lithium and electrolyte, so capacity fades.

## Theory

**When reduction happens.** A component is reduced when the electrode potential is below the component's reduction potential. Common carbonate solvents reduce at around 1 V versus Li/Li⁺, depending on the molecule and its surroundings. Lithium metal sits at 0 V, so every common electrolyte is reduced on it.

**What forms.** Reduction gives inorganic products, such as LiF, Li₂O and Li₂CO₃, and organic ones, such as lithium alkyl carbonates and oligomers. Which ones dominate depends on what reaches the surface first. Anions in the Li⁺ solvation shell tend to give inorganic, LiF-rich layers. Free solvent tends to give organic ones.

**Why growth should stop.** Electrons cross a thin insulating film by tunneling. Tunneling falls off exponentially with thickness: the transmission is roughly exp(−2κd), with κ = √(2mφ)/ħ for a barrier of height φ. A few nanometers are enough to make direct tunneling negligible.

**Why it often does not.**
- Electrons can also travel through defects and electronically conducting phases.
- Reduced species can carry electrons further: radical anions, or neutral lithium diffusing through the film.
- Electrodes that change volume, such as silicon and lithium metal, crack the film and expose fresh surface.

**Growth laws.** If the rate-limiting step is transport through the film, the growth rate falls as 1/L. Integrating dL/dt = k/L gives L = √(2kt): thickness grows with the square root of time. If a surface reaction limits growth instead, the rate is constant and thickness grows linearly. Plotting thickness or lost capacity against √t is a quick test.

**How simulations help.**
- DFT gives reduction energies and barriers of individual molecules on model surfaces.
- AIMD follows the first decomposition steps at an interface over picoseconds.
- Kinetic Monte Carlo and mesoscale models follow growth over much longer times.
- Continuum models connect growth to capacity fade.

No single method spans the whole process.

## Code

{{example:sei_growth.py}}

## Example

The script first estimates tunneling through films of increasing thickness. It then fits synthetic thickness data with both growth laws:

```text
barrier 2.0 eV: kappa = 7.25 /nm
  film 0.5 nm -> tunneling factor 7.1e-04
  film 1.0 nm -> tunneling factor 5.1e-07
  film 2.0 nm -> tunneling factor 2.6e-13
  film 3.0 nm -> tunneling factor 1.3e-19
barrier 3.0 eV: kappa = 8.87 /nm
  film 0.5 nm -> tunneling factor 1.4e-04
  film 1.0 nm -> tunneling factor 2.0e-08
  film 2.0 nm -> tunneling factor 3.8e-16
  film 3.0 nm -> tunneling factor 7.5e-24
L = k sqrt(t): k = 1.80 nm/h^0.5, rms = 0.10 nm
L = k t:       k = 0.302 nm/h,     rms = 1.98 nm
```

Each extra nanometer cuts tunneling by six to eight orders of magnitude. By this estimate, growth from direct tunneling alone should stop within a few nanometers. Real layers are often tens of nanometers thick, so some other electron path must exist.

The square-root law fits the synthetic data twenty times better than the linear law. With real data, a good √t fit points to transport-limited growth, but it does not say which species is transported.

Explore both estimates interactively. Move the barrier height and watch how many orders of magnitude one nanometer removes. Then switch the growth plot to √t: transport-limited growth becomes a straight line.

{{widget:sei-growth-lab}}

Try it yourself: how thick must a film with a 2 eV barrier be to bring the tunneling factor down to 10⁻¹⁰?
