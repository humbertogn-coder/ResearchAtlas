---
title: "Even and uneven lithium deposits"
summary: "Charge two lithium cells side by side, one slowly and one fast, and see why fast charging turns a flat deposit into branches."
level: introductory
estimated_minutes: 15
license: "Original ResearchAtlas demo content. License pending maintainer decision."
objectives:
  - Describe how lithium ions reach an anode and become metal.
  - Explain why atoms that have time to settle give a flat deposit.
  - Explain why fast deposition and ion depletion favor tips and branches.
  - Say why branched lithium is a safety and lifetime problem.
assumptions:
  - The animation and the code use lattice models with illustration units, not real rates or sizes.
  - Surface diffusion is represented by moving an atom to a lower nearby site.
references:
  - id: bai-2016
    citation: "Bai, P., Li, J., Brushett, F. R., & Bazant, M. Z. (2016). Transition of lithium growth mechanisms in liquid electrolytes. Energy & Environmental Science, 9, 3221–3229."
    doi: "10.1039/C6EE01674J"
---

## Concept

When a lithium metal battery charges, lithium ions travel through the electrolyte to the anode, take an electron there and become metal. Ideally the new metal forms a flat, dense layer. In practice it often grows as moss, whiskers or branches, called **dendrites**.

Watch two cells being charged at the same time:

{{widget:lithium-deposition}}

- **Slow charging (left).** Ions arrive one by one. Each new atom has time to slide along the surface into a low spot. The surface stays flat.
- **Fast charging (right).** Ions arrive faster than they can spread out. Whatever sticks out a little catches the next ions first, so it sticks out even more. Branches grow.

The roughness number measures how uneven the deposit is. It stays small on the left and keeps rising on the right.

## Theory

**Tips win.** A bump on the surface sits closer to the ions coming from the electrolyte and, in a real cell, in a stronger electric field. It collects more ions than the flat surface around it. This feedback amplifies any small unevenness.

**Settling wins when there is time.** Atoms and ions on the surface can move to better-bound sites. If the next ion arrives only after the last one has settled, the surface heals itself. Fast charging takes that time away.

**Running out of ions.** At high current, the electrolyte next to the anode is emptied of lithium ions faster than diffusion refills it. Once the surface concentration drops to zero, only the tips that reach into fresher electrolyte keep growing. The time this takes is **Sand's time**, the subject of the intermediate lesson.

**Why it matters.**
- Branches have a large surface, and each new surface forms new SEI, consuming lithium and electrolyte.
- Thin branches can break off and become "dead lithium" that no longer stores charge.
- A branch that crosses the separator short-circuits the cell, which is a safety risk.

## Code

Two classic lattice models capture the difference. In the *relaxed* model, each atom moves to the lowest nearby column, like the left panel. In the *ballistic* model, each atom sticks at first contact, even to the side of a taller neighbor, like the right panel.

{{example:deposition_roughness.py}}

## Example

```text
relaxed   mean height  20.0  roughness  0.8  tallest 22
ballistic mean height  37.4  roughness  3.4  tallest 47
```

The same 2000 atoms give two very different deposits. The ballistic one is almost twice as tall, because it traps empty space, and four times rougher. A porous, tall deposit is exactly what makes lithium metal anodes lose capacity and risk short circuits.

Try it: set `reach=0` in the relaxed model, so atoms cannot move at all. How does the roughness change as you add more atoms?
