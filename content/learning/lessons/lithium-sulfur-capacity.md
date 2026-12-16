---
title: "Lithium–sulfur: the polysulfide ladder and where the capacity is"
summary: "How sulfur is reduced step by step to Li2S, how much charge each step stores, and why the soluble steps cause the shuttle while the insoluble ones cause passivation."
level: intermediate
estimated_minutes: 25
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Compute the theoretical capacity of sulfur from Faraday's law.
  - Place each polysulfide on the reduction ladder and say whether it dissolves.
  - Explain the polysulfide shuttle and Li2S passivation.
  - Describe what host materials, SPAN and electrolyte design each try to fix.
assumptions:
  - Capacities are per gram of sulfur, not per gram of electrode or cell.
  - All sulfur is assumed to reach the same chain length at each point of the ladder.
  - Solubility statements refer to common ether electrolytes.
references:
  - id: manthiram-2014
    citation: "Manthiram, A., Fu, Y., Chung, S.-H., Zu, C., & Su, Y.-S. (2014). Rechargeable lithium–sulfur batteries. Chemical Reviews, 114, 11751–11787."
    doi: "10.1021/cr500062v"
  - id: ji-lee-nazar-2009
    citation: "Ji, X., Lee, K. T., & Nazar, L. F. (2009). A highly ordered nanostructured carbon–sulphur cathode for lithium–sulphur batteries. Nature Materials, 8, 500–506."
    doi: "10.1038/nmat2460"
---

## Concept

Sulfur is cheap, abundant and light. Each sulfur atom can take two electrons, so a sulfur cathode stores far more charge per gram than an intercalation cathode. The difficulty is the path. Sulfur is not reduced to Li₂S in one step. It goes through a ladder of lithium polysulfides, Li₂Sₓ, and some of them dissolve in the electrolyte.

## Theory

**Capacity from Faraday's law.** The specific capacity of a material is

Q = nF / (3.6 M)  (mAh/g)

where n is the number of electrons per formula unit, F is Faraday's constant and M is the molar mass. For sulfur, n = 2 and M = 32.06 g/mol, which gives about 1672 mAh/g.

**The ladder.** Reducing elemental S₈ to Li₂Sₓ takes 2/x electrons per sulfur atom. The long chains come first: Li₂S₈, Li₂S₆, Li₂S₄. Then come Li₂S₂ and Li₂S.

**Two plateaus.** A typical discharge in an ether electrolyte shows two voltage plateaus. The upper one, near 2.3–2.4 V versus Li/Li⁺, converts sulfur into long, soluble polysulfides. The lower one, near 2.1 V, converts them into insoluble Li₂S₂ and Li₂S. The lower plateau holds three quarters of the capacity.

**The shuttle.** Dissolved long-chain polysulfides diffuse to the lithium anode. There they are reduced to shorter chains, which can diffuse back and be oxidized again. This loop wastes charge, corrodes the anode and leaves an insulating Li₂S film on it.

**Passivation.** Li₂S and Li₂S₂ are electronic and ionic insulators. When they precipitate as a dense film on the cathode, the remaining sulfur can no longer be reached. The cell then stops before the theoretical capacity.

**What each strategy targets.**
- **Host materials.** Porous carbons, oxides, sulfides and 2D materials anchor polysulfides by adsorption. Simulations screen hosts by binding energy. The binding must be strong enough to hold the chains but not so strong that the host is passivated. It should also be compared in the presence of solvent.
- **SPAN.** In sulfurized polyacrylonitrile, sulfur is bound to a carbonized polymer backbone. Conversion proceeds solid to solid, with little dissolution, and works in carbonate electrolytes.
- **Electrolyte design.** Concentrated and localized high-concentration electrolytes lower polysulfide solubility and change the anode interphase.

## Code

{{example:sulfur_capacity.py}}

## Example

The script reports the cumulative capacity reached when all sulfur has become Li₂Sₓ:

```text
all sulfur as   cumulative capacity   share of full
Li2S8                209 mAh/g         12.5%
Li2S6                279 mAh/g         16.7%
Li2S4                418 mAh/g         25.0%
Li2S2                836 mAh/g         50.0%
Li2S                1672 mAh/g        100.0%
upper plateau (S8 -> Li2S4): 418 mAh/g; lower plateau (Li2S4 -> Li2S): 1254 mAh/g
```

Only a quarter of the capacity comes from the soluble steps. The remaining three quarters require solid products to form and grow. This is why the shuttle and passivation limit different parts of a discharge.

Explore the ladder on a discharge curve, and see how a small loss of sulfur per cycle compounds over hundreds of cycles:

{{widget:polysulfide-lab}}

Try it yourself: an electrode holds 70 wt% sulfur. What is its theoretical capacity per gram of electrode?
