---
title: "Ion solvation: reading the first shell from g(r)"
summary: "How a radial distribution function gives the number of neighbors around an ion, how to label the solvation structure, and why that structure shapes the interphase."
level: intermediate
estimated_minutes: 30
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute a coordination number from a radial distribution function.
  - Choose and report the cutoff of the first solvation shell.
  - Classify a solvation structure as SSIP, CIP or AGG.
  - Explain why anions in the first shell change what decomposes at the anode.
assumptions:
  - The system is homogeneous and isotropic, so g(r) depends on distance only.
  - The number density is that of the neighbor species being counted, not of all atoms.
  - The g(r) in the example is synthetic; real curves come from MD trajectories.
references:
  - id: allen-tildesley-2017
    citation: "Allen, M. P., & Tildesley, D. J. (2017). Computer Simulation of Liquids (2nd ed.). Oxford University Press."
  - id: yamada-2019
    citation: "Yamada, Y., Wang, J., Ko, S., Watanabe, E., & Yamada, A. (2019). Advances and issues in developing salt-concentrated battery electrolytes. Nature Energy, 4, 269–280."
    doi: "10.1038/s41560-019-0336-z"
---

## Concept

In a liquid electrolyte, each lithium ion carries a shell of neighbors: oxygen atoms of solvent molecules and, sometimes, salt anions. This first solvation shell decides much of the electrolyte's behavior. It sets how easily the ion sheds its neighbors at an electrode. It also decides which molecules arrive at the anode surface first, and so what the SEI is made of.

A molecular dynamics trajectory contains this structure. The radial distribution function, g(r), summarizes it in one curve.

## Theory

**The radial distribution function.** g(r) is the density of neighbors at distance r from a central ion, divided by the average density. It is zero where atoms cannot overlap. A sharp first peak marks the first shell. At long range g(r) tends to 1.

**Coordination number.** Integrating g(r) counts neighbors:

n(r_c) = 4πρ ∫₀^r_c g(r) r² dr

Here ρ is the number density of the neighbor species. The cutoff r_c is usually the first minimum after the first peak. Report it, because the count depends on it.

**Labels for the structure.**
- SSIP (solvent-separated ion pair): no anion in the first shell.
- CIP (contact ion pair): one anion bound to one cation.
- AGG (aggregate): an anion bridging two or more cations.

**Why concentration matters.** At low salt concentration, Li⁺ is surrounded mostly by solvent. As concentration rises, free solvent runs out and anions enter the shell, giving CIPs and AGGs. Anions near the anode are reduced first, which tends to give inorganic, LiF-rich interphases.

Localized high-concentration electrolytes (LHCEs) reach a similar shell at moderate overall concentration. They add a diluent that mixes with the electrolyte but hardly coordinates Li⁺. Weakly solvating solvents pursue the same goal by a different route.

**Practical checks.**
- Average over all ions and over enough time; one ion over a few picoseconds is not a statistic.
- Classical force fields often scale ionic charges down to mimic polarization. The scaling changes the shell, so compare with AIMD or with experiment where possible.
- AIMD gives more reliable structure but covers fewer ions and shorter times.

## Code

{{example:coordination_number.py}}

## Example

The script builds a synthetic Li–O g(r), finds the first minimum and integrates up to it:

```text
first minimum at 2.50 A
Li-O coordination number up to the minimum: 4.1
0 anion(s) in shell, anion shared by 0 Li -> SSIP (solvent-separated ion pair)
1 anion(s) in shell, anion shared by 1 Li -> CIP (contact ion pair)
2 anion(s) in shell, anion shared by 3 Li -> AGG (aggregate)
```

Four oxygen neighbors is a typical first shell for Li⁺ in carbonate and ether electrolytes. In a real analysis, you would also count anion oxygens separately. Then each Li⁺ would be labelled from how many anions it shares.

Explore the same integral interactively. Move the peak, change its height and width, or make the liquid denser, and watch the coordination number at the first minimum follow:

{{widget:solvation-lab}}

Try it yourself: move the cutoff 0.3 Å beyond the first minimum. How much does the coordination number change, and why does that argue for reporting the cutoff?
