---
title: "Solvatación de iones: leer la primera capa a partir de g(r)"
summary: "Cómo una función de distribución radial da el número de vecinos alrededor de un ion, cómo nombrar la estructura de solvatación y por qué esa estructura da forma a la interfase."
objectives:
  - Calcular un número de coordinación a partir de una función de distribución radial.
  - Elegir y reportar el corte de la primera capa de solvatación.
  - Clasificar una estructura de solvatación como SSIP, CIP o AGG.
  - Explicar por qué los aniones en la primera capa cambian lo que se descompone en el ánodo.
assumptions:
  - El sistema es homogéneo e isótropo, así que g(r) depende solo de la distancia.
  - La densidad numérica es la de la especie vecina que se cuenta, no la de todos los átomos.
  - La g(r) del ejemplo es sintética; las curvas reales salen de trayectorias de MD.
---

## Concept

En un electrolito líquido, cada ion de litio lleva consigo una capa de vecinos: átomos de oxígeno de las moléculas de disolvente y, a veces, aniones de la sal. Esta primera capa de solvatación decide buena parte del comportamiento del electrolito. Fija qué tan fácil se desprende el ion de sus vecinos en un electrodo. También decide qué moléculas llegan primero a la superficie del ánodo y, por lo tanto, de qué está hecha la SEI.

Una trayectoria de dinámica molecular contiene esta estructura. La función de distribución radial, g(r), la resume en una curva.

## Theory

**La función de distribución radial.** g(r) es la densidad de vecinos a una distancia r de un ion central, dividida entre la densidad promedio. Vale cero donde los átomos no pueden traslaparse. Un primer pico agudo marca la primera capa. A distancias grandes g(r) tiende a 1.

**Número de coordinación.** Integrar g(r) cuenta vecinos:

n(r_c) = 4πρ ∫₀^r_c g(r) r² dr

Aquí ρ es la densidad numérica de la especie vecina. El corte r_c suele ser el primer mínimo después del primer pico. Repórtalo, porque la cuenta depende de él.

**Nombres para la estructura.**
- SSIP (par iónico separado por disolvente): ningún anión en la primera capa.
- CIP (par iónico de contacto): un anión unido a un catión.
- AGG (agregado): un anión que une dos o más cationes.

**Por qué importa la concentración.** A baja concentración de sal, el Li⁺ está rodeado sobre todo de disolvente. Al subir la concentración, el disolvente libre se acaba y los aniones entran en la capa, lo que da CIP y AGG. Los aniones cerca del ánodo se reducen primero, lo que tiende a dar interfases inorgánicas ricas en LiF.

Los electrolitos de alta concentración localizada (LHCE) logran una capa parecida con una concentración global moderada. Agregan un diluyente que se mezcla con el electrolito pero casi no coordina al Li⁺. Los disolventes de solvatación débil persiguen la misma meta por otro camino.

**Comprobaciones prácticas.**
- Promedia sobre todos los iones y durante suficiente tiempo; un ion durante unos picosegundos no es una estadística.
- Los campos de fuerza clásicos a menudo reducen las cargas iónicas para imitar la polarización. Ese escalamiento cambia la capa, así que compara con AIMD o con experimentos cuando sea posible.
- La AIMD da una estructura más confiable pero cubre menos iones y tiempos más cortos.

## Code

Los comentarios del código están en inglés.

{{example:coordination_number.py}}

## Example

El programa construye una g(r) Li–O sintética, encuentra el primer mínimo e integra hasta él:

```text
first minimum at 2.50 A
Li-O coordination number up to the minimum: 4.1
0 anion(s) in shell, anion shared by 0 Li -> SSIP (solvent-separated ion pair)
1 anion(s) in shell, anion shared by 1 Li -> CIP (contact ion pair)
2 anion(s) in shell, anion shared by 3 Li -> AGG (aggregate)
```

Cuatro vecinos de oxígeno es una primera capa típica del Li⁺ en electrolitos de carbonatos y de éteres. En un análisis real también contarías por separado los oxígenos de los aniones. Así cada Li⁺ quedaría clasificado según cuántos aniones comparte.

Explora la misma integral de forma interactiva. Mueve el pico, cambia su altura y su ancho, o haz el líquido más denso, y observa cómo cambia el número de coordinación en el primer mínimo:

{{widget:solvation-lab}}

Pruébalo tú: mueve el corte 0.3 Å más allá del primer mínimo. ¿Cuánto cambia el número de coordinación y por qué eso es un argumento para reportar el corte?
