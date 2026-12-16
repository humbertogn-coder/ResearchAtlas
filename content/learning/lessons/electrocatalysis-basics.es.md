---
title: "Cuatro pasos del agua al oxígeno"
summary: "Observa cómo un sitio catalítico convierte agua en oxígeno en cuatro pasos de protón y electrón, y encuentra el potencial al que por fin todos los pasos van cuesta abajo."
objectives:
  - Describir los cuatro pasos de la reacción de evolución de oxígeno sobre un sitio de una superficie.
  - Explicar cómo un potencial aplicado inclina un diagrama de energía libre.
  - Explicar qué son el paso limitante y el sobrepotencial.
  - Decir por qué un catalizador ideal tendría cuatro pasos iguales.
assumptions:
  - Cada paso transfiere un protón y un electrón, como en el electrodo de hidrógeno computacional.
  - Las energías libres corresponden a un óxido sintético; se ignoran las barreras cinéticas.
---

## Concept

Separar el agua en hidrógeno y oxígeno guarda electricidad como combustible. La mitad difícil es producir oxígeno: la **reacción de evolución de oxígeno** (OER, por sus siglas en inglés). Sobre la superficie de un catalizador ocurre en un sitio, en cuatro pasos. Cada paso quita un protón (H⁺) y un electrón:

1. H₂O → OH* (el * marca una especie unida al sitio)
2. OH* → O*
3. O* → OOH* (se une una segunda molécula de agua)
4. OOH* → O₂, que se va y deja libre el sitio

Mueve el potencial aplicado y observa:

{{widget:oer-staircase}}

A la derecha, los cinco estados se dibujan según su energía libre. A potencial bajo algunos pasos van cuesta arriba (línea roja punteada) y el sitio se atora ahí. Sube el potencial: cada paso se inclina hacia abajo la misma cantidad. Cuando el último paso cuesta arriba se vuelve cuesta abajo, el oxígeno se desprende.

## Theory

**Por qué el potencial inclina la escalera.** Cada paso le entrega un electrón al electrodo. Subir el potencial del electrodo 1 V hace que cada electrón entregado valga 1 eV más, así que cada paso baja 1 eV. Después de cuatro pasos, la bajada total es de 4 eV por volt.

**Lo ideal y lo real.** La reacción completa necesita 4.92 eV, que son 4 × 1.23 eV, así que el potencial de equilibrio es 1.23 V. Un catalizador perfecto repartiría esos 4.92 eV en cuatro pasos iguales de 1.23 eV y trabajaría justo a 1.23 V. Las superficies reales tienen pasos desiguales.

**El paso limitante.** El paso más grande lo decide todo. Su tamaño, en eV, es el potencial necesario para que toda la escalera vaya cuesta abajo: el **potencial límite** U_L. El potencial extra por encima de 1.23 V es el **sobrepotencial**, η = U_L − 1.23 V, y es energía que se pierde como calor.

**Qué agregan los cálculos.** La teoría del funcional de la densidad da la energía libre de OH*, O* y OOH* sobre una superficie candidata. De esos tres números salen directamente la escalera, U_L y η, lo que permite evaluar muchos materiales antes de que alguien los fabrique. Los cálculos también estudian lo que este cuadro simple deja fuera: las barreras, el disolvente y si el propio catalizador se disuelve a estos potenciales.

## Code

El programa indica qué pasos van cuesta arriba a tres potenciales y encuentra el potencial límite. Los comentarios del código están en inglés.

{{example:oer_downhill.py}}

## Example

```text
U = 0.00 V: uphill steps: H2O + * -> OH* (+0.90 eV), OH* -> O* (+1.50 eV), O* -> OOH* (+1.70 eV), OOH* -> O2 + * (+0.82 eV)
U = 1.23 V: uphill steps: OH* -> O* (+0.27 eV), O* -> OOH* (+0.47 eV)
U = 1.70 V: uphill steps: none
limiting potential 1.70 V, overpotential 0.47 V
```

Al potencial de equilibrio, dos pasos siguen cuesta arriba. Solo a 1.70 V, el tamaño del paso más grande (O* → OOH*), corre todo el ciclo. Este catalizador desperdicia 0.47 V.

Pruébalo: baja la energía libre de OOH* a 3.90 eV. ¿Qué paso limita ahora y cuál es el sobrepotencial?
