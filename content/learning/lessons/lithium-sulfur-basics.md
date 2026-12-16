---
title: "Sulfur on its way to Li₂S"
summary: "Follow a sulfur cathode through one discharge: sulfur rings become dissolved chains, then solid Li₂S, and some chains escape to the anode."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe the polysulfide ladder from S₈ to Li₂S.
  - Explain why a lithium–sulfur discharge shows two voltage plateaus.
  - Explain the shuttle effect and why small losses per cycle matter.
assumptions:
  - The animation and its voltage curve are illustrative.
  - The fade model loses the same fraction of the sulfur in every cycle.
references:
  - id: manthiram-2014
    citation: "Manthiram, A., Fu, Y., Chung, S.-H., Zu, C., & Su, Y.-S. (2014). Rechargeable lithium–sulfur batteries. Chemical Reviews, 114, 11751–11787."
    doi: "10.1021/cr500062v"
---

## Concept

Sulfur is cheap and light, and every sulfur atom can take two electrons. That makes it a very attractive cathode. The catch is that sulfur does not go to its final product, Li₂S, in one step. It climbs down a **ladder of lithium polysulfides**, Li₂Sₓ, and the middle rungs dissolve in the electrolyte.

Watch one discharge:

{{widget:polysulfide-ladder}}

- At the top, the highlighted rung shows where the sulfur is on the ladder.
- **Yellow chains** leaving the cathode are dissolved polysulfides. They appear during the first, higher voltage plateau.
- **Squares on the cathode** are solid Li₂S. They form during the second, lower plateau.
- With the box ticked, some chains wander across to the lithium anode and react there. Their sulfur is lost, and the discharge stops early.

## Theory

**The ladder.** Going from S₈ to Li₂Sₓ takes 2 electrons for every x sulfur atoms. Long chains (x = 8, 6, 4) need few electrons per sulfur; the last steps, to Li₂S₂ and Li₂S, need many. Only a quarter of the total capacity comes from making the long chains.

**Two plateaus.** The upper plateau, near 2.3–2.4 V, turns sulfur into soluble long chains. The lower plateau, near 2.1 V, turns them into insoluble Li₂S₂ and Li₂S, which must find a place to grow on the cathode. That is three quarters of the capacity.

**The shuttle.** Dissolved chains can diffuse through the separator to the lithium anode. There they are reduced, and some shorter chains can drift back and be oxidized again. This wastes charge, corrodes the anode, and removes sulfur from the cathode.

**Small losses add up.** Losing even a fraction of a percent of the sulfur per cycle compounds over hundreds of cycles. This is why so much research goes into hosts that hold on to the chains, electrolytes that dissolve fewer of them, and cathodes such as sulfurized polyacrylonitrile (SPAN) in which sulfur stays bound to a polymer.

## Code

The script counts electrons per sulfur along the ladder and computes how much capacity is left after many cycles at a constant loss per cycle.

{{example:shuttle_fade.py}}

## Example

```text
all sulfur as Li2S8: 0.25 e per S,    209 mAh/g
all sulfur as Li2S6: 0.33 e per S,    279 mAh/g
all sulfur as Li2S4: 0.50 e per S,    418 mAh/g
all sulfur as Li2S2: 1.00 e per S,    836 mAh/g
all sulfur as Li2S: 2.00 e per S,   1672 mAh/g
losing 0.1% per cycle: 90% left after 100 cycles, 61% after 500
losing 0.5% per cycle: 61% left after 100 cycles, 8% after 500
losing 1.0% per cycle: 37% left after 100 cycles, 1% after 500
```

The full ladder gives 1672 mAh per gram of sulfur, but only 418 of it comes from the soluble chains. A loss of half a percent per cycle sounds small; after 500 cycles it leaves less than a tenth of the capacity.

Try it: what loss per cycle keeps 80% of the capacity after 500 cycles?
