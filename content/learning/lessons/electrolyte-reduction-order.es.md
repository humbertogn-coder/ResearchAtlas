---
title: "¿Qué componente del electrolito se reduce primero?"
summary: "Llevar energías libres de reducción calculadas a la escala de Li/Li+ para ordenar disolventes, aditivos y aniones, y contar los electrones que toma una molécula en una simulación."
objectives:
  - Convertir una energía libre de reducción en un potencial de reducción frente a Li/Li+.
  - Predecir qué componentes se reducen a un potencial de electrodo dado.
  - Explicar por qué el orden calculado para moléculas aisladas puede cambiar en una interfaz real.
  - Contar los electrones transferidos a una molécula a partir de su carga a lo largo de una trayectoria.
assumptions:
  - Las energías libres de reducción incluyen la solvatación, de un modelo de disolvente implícito o explícito.
  - El potencial absoluto del electrodo estándar de hidrógeno se toma como 4.44 V; otras convenciones desplazan todos los valores por igual.
  - Las especies, las energías libres y la traza de carga del ejemplo son sintéticas.
---

## Concept

Un electrolito contiene varias especies que pueden tomar electrones: disolventes, aditivos, aniones de la sal e impurezas como el agua. En un ánodo de bajo potencial, cuál se reduce primero decide de qué está hecha la interfase. Los aditivos se diseñan para reducirse antes que el disolvente, de modo que sus productos pasiven primero la superficie.

Un cálculo puede ordenar estas especies. Da una energía libre de reducción para cada una. Llevar esas energías a la misma escala que el potencial del electrodo las convierte en una predicción.

## Theory

**De la energía libre al potencial.** Para A + n e⁻ → Aⁿ⁻ en disolución, con energía libre de reducción ΔG_red en eV, el potencial de reducción absoluto es E_abs = −ΔG_red / n (en V). Para compararlo con un electrodo de batería, resta el potencial absoluto del electrodo Li/Li⁺:

E (vs Li/Li⁺) = −ΔG_red / n − E_abs(Li/Li⁺)

Con 4.44 V para el electrodo estándar de hidrógeno y −3.04 V para Li⁺/Li, E_abs(Li/Li⁺) = 1.40 V.

**La regla.** Una especie puede reducirse cuando el potencial del electrodo está por debajo de su potencial de reducción. Conforme el ánodo se carga y su potencial baja, las especies se reducen en orden de potencial de reducción decreciente.

**Por qué el orden de moléculas aisladas es solo un comienzo.**
- **Los vecinos cambian la energía.** Un ion Li⁺ coordinado a una molécula de disolvente la hace más fácil de reducir. Un anión en la capa de solvatación puede reducirse antes que el disolvente libre.
- **La superficie cambia el camino.** En una superficie metálica, la transferencia de electrones compite con la ruptura de enlaces. Una molécula puede descomponerse al tomar el electrón.
- **Los orbitales no son potenciales.** Una energía LUMO baja sugiere una reducción fácil, pero el potencial depende de la energía libre de toda la reacción, incluidas la solvatación y la relajación.

**Contar electrones en una simulación.** En una AIMD de interfaz, el análisis de carga asigna una carga neta a cada molécula en cada cuadro. Una caída de cerca de una unidad marca una transferencia de electrón. Los cuadros individuales fluctúan, así que usa un umbral para la primera transferencia y un promedio sobre muchos cuadros para la cuenta final.

## Code

Los comentarios del código están en inglés.

{{example:electrolyte_reduction.py}}

## Example

El programa ordena cuatro especies sintéticas. Después indica cuáles se reducen a tres potenciales de electrodo y lee una traza de carga sintética:

```text
E_abs(Li/Li+) = 1.40 V
salt anion D  dG_red = -3.10 eV -> E = 1.70 V vs Li/Li+
additive C    dG_red = -2.85 eV -> E = 1.45 V vs Li/Li+
solvent B     dG_red = -2.25 eV -> E = 0.85 V vs Li/Li+
solvent A     dG_red = -2.05 eV -> E = 0.65 V vs Li/Li+
electrode at 1.5 V: reduced -> salt anion D
electrode at 1.0 V: reduced -> salt anion D, additive C
electrode at 0.0 V: reduced -> salt anion D, additive C, solvent B, solvent A
first frame with >= 0.5 e gained: 61; electrons gained at the end: 2.00
```

A 0 V, el potencial del litio metálico, todas las especies pueden reducirse. El orden sigue importando, porque los primeros productos cubren la superficie y frenan la reducción de todo lo demás. La traza de carga muestra una molécula que tomó dos electrones, uno a la vez.

Explora la conversión de forma interactiva. Cambia cualquier energía libre de reducción, cambia la convención del electrodo de hidrógeno y mueve el potencial del electrodo para ver qué especies se reducen en equilibrio:

{{widget:reduction-lab}}

Pruébalo tú: con la otra convención común, 4.28 V para el electrodo de hidrógeno, ¿cómo cambian los cuatro potenciales? ¿Cambia el orden?
