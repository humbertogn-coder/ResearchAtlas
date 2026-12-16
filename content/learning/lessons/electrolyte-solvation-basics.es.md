---
title: "Qué rodea a un ion de litio"
summary: "Mira cómo se acomodan las moléculas de disolvente y los aniones alrededor del Li⁺ en un electrolito diluido, uno concentrado y uno de alta concentración localizada, y por qué ese acomodo decide qué llega al ánodo."
objectives:
  - Describir con palabras la primera capa de solvatación de un ion de litio.
  - Distinguir pares iónicos separados por disolvente, pares iónicos de contacto y agregados.
  - Explicar qué hace un diluyente en un electrolito de alta concentración localizada.
  - Relacionar la capa de solvatación con el tipo de SEI que se forma.
assumptions:
  - Los dibujos y las cuentas de la animación son ilustrativos, no el resultado de una simulación.
  - Los tipos de capa se definen con una sola distancia de corte, como en la mayoría de los análisis de trayectorias.
---

## Concept

Un ion de litio en un electrolito líquido nunca está solo. Su carga positiva atrae a los átomos de oxígeno de las moléculas de disolvente cercanas, y a veces a los aniones negativos de la sal, y forma una primera **capa de solvatación** muy cerrada. Lo que está en esa capa viaja con el ion y llega con él al electrodo.

Cambia entre los tres electrolitos y observa cómo cambia la capa:

{{widget:solvation-shells}}

- **Diluido (cerca de 1 M).** Sobra disolvente. Cada Li⁺ está rodeado de moléculas de disolvente y los aniones flotan libres. Son **pares iónicos separados por disolvente**.
- **Alta concentración.** No alcanza el disolvente para todos. Los aniones entran en la capa y un mismo anión puede tocar dos o tres iones Li⁺ a la vez. Son **pares iónicos de contacto** y **agregados**.
- **Alta concentración localizada.** Se agrega un tercer líquido, el **diluyente**. Se mezcla con el disolvente pero casi no se une al Li⁺. Los cúmulos ricos en aniones sobreviven; solo quedan más separados.

## Theory

**Por qué importa la capa.** En un ánodo de litio metálico, las especies de la capa son las primeras en encontrarse con los electrones. Una capa llena de disolvente da descomposición del disolvente y una SEI orgánica, muchas veces frágil. Una capa llena de aniones da descomposición de aniones y una SEI inorgánica rica en LiF, que suele proteger mejor al litio.

**El compromiso de la concentración.** Meter más sal pone aniones en la capa, pero el líquido se vuelve viscoso, conduce mal y cuesta más. Un buen diluyente conserva la estructura local del electrolito concentrado y regresa la viscosidad y el costo a valores bajos. Un diluyente debe:
- mezclarse con el disolvente,
- coordinar muy poco al Li⁺, para quedarse fuera de la capa,
- ser estable en los dos electrodos.

Los éteres fluorados son una elección común.

**Cómo ven la capa las simulaciones.** En una trayectoria de dinámica molecular se examina cada Li⁺ cuadro por cuadro. Toda molécula más cercana que una distancia de corte cuenta como parte de la primera capa. Al contar disolventes y aniones, y revisar si un anión toca más de un Li⁺, cada capa queda clasificada en uno de los tres tipos. La lección intermedia muestra de dónde sale ese corte: el primer mínimo de la función de distribución radial.

## Code

Este programa hace esa clasificación con capas escritas a mano. En un análisis real, las listas salen de la trayectoria. Los comentarios del código están en inglés.

{{example:solvation_shells.py}}

## Example

```text
dilute        SSIP 80%, CIP 20%, AGG 0%; anions per shell 0.2
concentrated  SSIP 0%, CIP 0%, AGG 100%; anions per shell 2.6
```

En el electrolito diluido, cuatro de cada cinco iones de litio no tienen ningún anión en su capa. En el concentrado, todas las capas son agregados, con más de dos aniones en promedio. Un electrolito de alta concentración localizada busca el segundo resultado con la viscosidad del primero.

Pruébalo: agrega la capa `{"solvent": 2, "anion_contacts": [1, 1]}` a la lista diluida. ¿Como qué tipo se cuenta y cómo cambia la proporción?
