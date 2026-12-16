---
title: "Evolución de oxígeno con el electrodo de hidrógeno computacional"
summary: "Cómo las energías libres de adsorción de DFT dan un potencial límite y un sobrepotencial teórico para la reacción de evolución de oxígeno, y por qué las relaciones de escala ponen un piso."
objectives:
  - Escribir los cuatro pasos de transferencia de protón y electrón de la reacción de evolución de oxígeno.
  - Usar el electrodo de hidrógeno computacional para desplazar las energías libres de los pasos con el potencial.
  - Encontrar el potencial límite, el paso que determina el potencial y el sobrepotencial.
  - Explicar por qué la relación de escala entre OH* y OOH* fija un sobrepotencial mínimo.
assumptions:
  - El mecanismo asociativo de cuatro pasos sobre un solo sitio activo.
  - Solo termodinámica; se ignoran las barreras cinéticas de los pasos.
  - Las energías libres están a 0 V frente al RHE e incluyen correcciones de punto cero y de entropía.
  - Las energías libres de adsorción del ejemplo son inventadas.
---

## Concept

Separar el agua necesita un catalizador para la reacción de evolución de oxígeno (OER) en el ánodo. La reacción es lenta, así que las celdas reales trabajan bastante por encima del potencial de equilibrio de 1.23 V. El exceso es el sobrepotencial. La DFT no puede simular con facilidad un electrodo bajo potencial. El electrodo de hidrógeno computacional evita ese problema con un truco contable sencillo.

## Theory

**Los pasos.** En el mecanismo asociativo, se retiran cuatro pares de protón y electrón, uno a la vez, de intermediarios adsorbidos:

1. * + H₂O → OH* + (H⁺ + e⁻)
2. OH* → O* + (H⁺ + e⁻)
3. O* + H₂O → OOH* + (H⁺ + e⁻)
4. OOH* → * + O₂ + (H⁺ + e⁻)

**El truco.** A 0 V frente al electrodo reversible de hidrógeno (RHE), un par protón-electrón tiene la misma energía libre que ½ H₂. Por eso cada paso puede calcularse con moléculas neutras. A un potencial U, cada paso que libera un electrón se desplaza −eU.

**Contabilidad.** Con las energías libres de adsorción G(OH*), G(O*) y G(OOH*), referidas a H₂O y H₂, las energías libres de los cuatro pasos son:
- G(OH*)
- G(O*) − G(OH*)
- G(OOH*) − G(O*)
- 4.92 eV − G(OOH*)

Siempre suman 4.92 eV, cuatro veces 1.23 eV.

**Potencial límite.** La reacción va cuesta abajo en todos los pasos una vez que eU iguala al paso más grande. Ese potencial es el potencial límite U_L. Su paso es el que determina el potencial, y el sobrepotencial teórico es η = U_L − 1.23 V. Un catalizador ideal tendría cuatro pasos de exactamente 1.23 eV.

**Relaciones de escala.** OH* y OOH* se enlazan ambos a través de un átomo de oxígeno, así que sus energías se mueven juntas. En muchas superficies G(OOH*) − G(OH*) ≈ 3.2 eV en vez de los 2.46 eV ideales. Entonces los pasos 2 y 3 suman unos 3.2 eV, y el mayor de los dos vale al menos 1.6 eV. El sobrepotencial no puede bajar de unos 0.37 V sin romper la relación. Graficar η frente a G(O*) − G(OH*) da el conocido volcán.

**Lo que el modelo deja fuera.**
- Las barreras cinéticas.
- El disolvente explícito y los campos en la interfaz.
- La estabilidad del catalizador al potencial de trabajo. Los óxidos pueden disolverse o reestructurarse en condiciones de OER, así que compara las predicciones con la actividad y la durabilidad medidas antes de confiar en ellas.

## Code

Los comentarios del código están en inglés.

{{example:oer_limiting_potential.py}}

## Example

El programa evalúa dos superficies de óxido inventadas y luego sigue el sobrepotencial bajo la relación de escala:

```text
oxide A: steps = 0.90, 1.50, 1.70, 0.82 eV -> U_L = 1.70 V (step 3), eta = 0.47 V
oxide B: steps = 1.40, 1.90, 1.20, 0.42 eV -> U_L = 1.90 V (step 2), eta = 0.67 V
with G_OOH = G_OH + 3.2 eV:
  G_O - G_OH = 1.2 eV -> eta = 0.77 V
  G_O - G_OH = 1.6 eV -> eta = 0.37 V
  G_O - G_OH = 2.0 eV -> eta = 0.77 V
```

En el óxido A, formar OOH* limita la reacción. En el óxido B, que enlaza al O* más débilmente en relación con el OH*, limita el paso que forma O*. Dopar o tensionar una superficie mueve estas energías. El descriptor indica entonces hacia dónde moverlas.

Explora la misma contabilidad de forma interactiva. Mueve las tres energías libres de adsorción, luego activa la relación de escala e intenta bajar el sobrepotencial de 0.37 V:

{{widget:oer-lab}}

Pruébalo tú: cambia G(OOH*) del óxido A a 3.9 eV. ¿Qué paso limita ahora la reacción y cuál es el sobrepotencial?
