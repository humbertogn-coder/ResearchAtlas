---
title: "The SEI: a protective layer that builds itself"
summary: "Watch an anode coat itself with the products of electrolyte decomposition, and see why the coating should stop growing but often does not."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe in words how the solid electrolyte interphase (SEI) forms on an anode.
  - Explain why a good SEI blocks electrons but lets lithium ions through.
  - Name two reasons why a real SEI keeps growing.
assumptions:
  - The animation uses one uniform layer and illustration units, not real thicknesses or rates.
  - Every electron that gets through decomposes exactly one molecule.
references:
  - id: peled-1979
    citation: "Peled, E. (1979). The electrochemical behavior of alkali and alkaline earth metals in nonaqueous battery systems: the solid electrolyte interphase model. Journal of The Electrochemical Society, 126, 2047–2051."
    doi: "10.1149/1.2128859"
---

## Concept

A lithium metal anode sits at a potential where the electrolyte is not stable. Electrons leave the metal and reduce solvent molecules and salt anions that touch it. The pieces that do not dissolve stay on the surface as a thin solid film: the **solid electrolyte interphase**, or SEI.

Press play and watch three things at once:

{{widget:sei-growth}}

- **Blue dots** are electrons leaving the metal. Early on, almost all of them reach the electrolyte, and each one that does breaks a molecule.
- **Squares** are the solid products. They pile up and the layer gets thicker.
- **Purple dots** are lithium ions. They cross the layer no matter how thick it is.

As the layer thickens, fewer electrons get through, so the growth slows down by itself. The small plot in the corner shows it: steep at first, then almost flat.

## Theory

**Why the layer protects the cell.** A battery needs lithium ions to move between the electrodes, and electrons to go through the external circuit. A layer that lets ions through but blocks electrons is ideal: the electrolyte stops reacting, and the cell keeps working.

**Why growth slows down.** Electrons cross a thin insulating film by quantum tunneling. The chance of getting through drops very quickly with thickness. In the animation, each small extra thickness divides the chance by the same factor. After a few of those, almost no electron gets through.

**Why it does not stop completely.** Tick the box *Electrode cracks the layer* and watch again:

- Electrodes that swell and shrink during cycling, such as lithium metal and silicon, crack the layer and expose fresh metal. Growth restarts at every crack.
- Real layers also have defects and conducting phases that let a few electrons leak through. The animation keeps a small leak, which is why the layer never stops completely.

Every bit of new SEI uses up lithium and electrolyte. That is one of the main reasons batteries lose capacity over time.

## Code

The animation runs this model. Each step, some electrons leave the metal; each one crosses with probability $e^{-L/\lambda}$ plus a small leak; every crossing adds a little to the thickness $L$.

{{example:sei_toy_model.py}}

## Example

Running the script prints the thickness at a few steps, without and with a leak:

```text
leak 0.00 -> step 10: 2.70, step 50: 4.10, step 100: 4.80, step 200: 5.35, step 400: 6.15
leak 0.01 -> step 10: 2.80, step 50: 4.35, step 100: 5.55, step 200: 6.80, step 400: 9.00
```

Without a leak, the first 10 steps build almost half of what 400 steps build: the layer slows itself down. With a leak of 1%, the layer keeps growing at an almost constant rate at the end.

Things to try:

1. Change `decay_length` to 2. The layer has to get twice as thick to block electrons equally well.
2. Set `leak=0.05`. Growth no longer slows much: this is what a poor, leaky SEI looks like.

The intermediate lesson on the same topic replaces these illustration units with real tunneling estimates and growth laws.
