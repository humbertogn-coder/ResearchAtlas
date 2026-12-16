---
title: "Litio-azufre: la escalera de polisulfuros y dónde está la capacidad"
summary: "Cómo se reduce el azufre paso a paso hasta Li2S, cuánta carga guarda cada paso y por qué los pasos solubles causan la lanzadera mientras que los insolubles causan pasivación."
objectives:
  - Calcular la capacidad teórica del azufre con la ley de Faraday.
  - Ubicar cada polisulfuro en la escalera de reducción y decir si se disuelve.
  - Explicar la lanzadera de polisulfuros y la pasivación por Li2S.
  - Describir qué intentan resolver los materiales anfitriones, el SPAN y el diseño del electrolito.
assumptions:
  - Las capacidades son por gramo de azufre, no por gramo de electrodo ni de celda.
  - Se supone que todo el azufre alcanza la misma longitud de cadena en cada punto de la escalera.
  - Lo que se dice sobre solubilidad se refiere a electrolitos de éter comunes.
---

## Concept

El azufre es barato, abundante y ligero. Cada átomo de azufre puede tomar dos electrones, así que un cátodo de azufre guarda mucha más carga por gramo que un cátodo de intercalación. La dificultad está en el camino. El azufre no se reduce a Li₂S en un solo paso. Pasa por una escalera de polisulfuros de litio, Li₂Sₓ, y algunos se disuelven en el electrolito.

## Theory

**Capacidad a partir de la ley de Faraday.** La capacidad específica de un material es

Q = nF / (3.6 M)  (mAh/g)

donde n es el número de electrones por unidad de fórmula, F es la constante de Faraday y M es la masa molar. Para el azufre, n = 2 y M = 32.06 g/mol, lo que da unos 1672 mAh/g.

**La escalera.** Reducir el S₈ elemental a Li₂Sₓ toma 2/x electrones por átomo de azufre. Primero vienen las cadenas largas: Li₂S₈, Li₂S₆, Li₂S₄. Luego vienen Li₂S₂ y Li₂S.

**Dos mesetas.** Una descarga típica en un electrolito de éter muestra dos mesetas de voltaje. La superior, cerca de 2.3–2.4 V frente a Li/Li⁺, convierte el azufre en polisulfuros largos y solubles. La inferior, cerca de 2.1 V, los convierte en Li₂S₂ y Li₂S insolubles. La meseta inferior guarda tres cuartas partes de la capacidad.

**La lanzadera.** Los polisulfuros de cadena larga disueltos se difunden hacia el ánodo de litio. Ahí se reducen a cadenas más cortas, que pueden difundirse de regreso y oxidarse otra vez. Este ciclo desperdicia carga, corroe el ánodo y deja una película aislante de Li₂S sobre él.

**Pasivación.** El Li₂S y el Li₂S₂ son aislantes electrónicos e iónicos. Cuando precipitan como una película densa sobre el cátodo, el azufre restante ya no puede alcanzarse. La celda se detiene entonces antes de la capacidad teórica.

**Qué ataca cada estrategia.**
- **Materiales anfitriones.** Los carbones porosos, óxidos, sulfuros y materiales 2D anclan los polisulfuros por adsorción. Las simulaciones evalúan anfitriones por su energía de enlace. El enlace debe ser lo bastante fuerte para retener las cadenas, pero no tanto que el anfitrión se pasive. También debe compararse en presencia del disolvente.
- **SPAN.** En el poliacrilonitrilo sulfurado, el azufre está unido a una cadena de polímero carbonizada. La conversión ocurre de sólido a sólido, con poca disolución, y funciona en electrolitos de carbonatos.
- **Diseño del electrolito.** Los electrolitos concentrados y de alta concentración localizada bajan la solubilidad de los polisulfuros y cambian la interfase del ánodo.

## Code

Los comentarios del código están en inglés.

{{example:sulfur_capacity.py}}

## Example

El programa reporta la capacidad acumulada alcanzada cuando todo el azufre se ha vuelto Li₂Sₓ:

```text
all sulfur as   cumulative capacity   share of full
Li2S8                209 mAh/g         12.5%
Li2S6                279 mAh/g         16.7%
Li2S4                418 mAh/g         25.0%
Li2S2                836 mAh/g         50.0%
Li2S                1672 mAh/g        100.0%
upper plateau (S8 -> Li2S4): 418 mAh/g; lower plateau (Li2S4 -> Li2S): 1254 mAh/g
```

Solo una cuarta parte de la capacidad sale de los pasos solubles. Las otras tres cuartas partes requieren que se formen y crezcan productos sólidos. Por eso la lanzadera y la pasivación limitan partes distintas de una descarga.

Explora la escalera sobre una curva de descarga y mira cómo una pequeña pérdida de azufre por ciclo se compone a lo largo de cientos de ciclos:

{{widget:polysulfide-lab}}

Pruébalo tú: un electrodo tiene 70 % en peso de azufre. ¿Cuál es su capacidad teórica por gramo de electrodo?
