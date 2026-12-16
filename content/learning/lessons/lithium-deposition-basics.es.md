---
title: "Depósitos de litio parejos y disparejos"
summary: "Carga dos celdas de litio lado a lado, una despacio y otra rápido, y mira por qué la carga rápida convierte un depósito plano en ramas."
objectives:
  - Describir cómo llegan los iones de litio a un ánodo y se vuelven metal.
  - Explicar por qué los átomos que tienen tiempo de acomodarse dan un depósito plano.
  - Explicar por qué el depósito rápido y el agotamiento de iones favorecen puntas y ramas.
  - Decir por qué el litio ramificado es un problema de seguridad y de vida útil.
assumptions:
  - La animación y el código usan modelos de red con unidades de ilustración, no velocidades ni tamaños reales.
  - La difusión superficial se representa moviendo un átomo a un sitio cercano más bajo.
---

## Concept

Cuando se carga una batería de litio metálico, los iones de litio viajan por el electrolito hasta el ánodo, toman ahí un electrón y se vuelven metal. Lo ideal es que el metal nuevo forme una capa plana y densa. En la práctica muchas veces crece como musgo, como bigotes o como ramas, llamadas **dendritas**.

Observa dos celdas que se cargan al mismo tiempo:

{{widget:lithium-deposition}}

- **Carga lenta (izquierda).** Los iones llegan de uno en uno. Cada átomo nuevo tiene tiempo de deslizarse por la superficie hasta un hueco. La superficie sigue plana.
- **Carga rápida (derecha).** Los iones llegan más rápido de lo que pueden repartirse. Lo que sobresale un poco atrapa primero a los siguientes iones y sobresale todavía más. Crecen ramas.

El número de rugosidad mide qué tan disparejo es el depósito. A la izquierda se queda pequeño y a la derecha no deja de subir.

## Theory

**Las puntas ganan.** Un bulto en la superficie está más cerca de los iones que vienen del electrolito y, en una celda real, en un campo eléctrico más fuerte. Junta más iones que la superficie plana a su alrededor. Esta retroalimentación amplifica cualquier desigualdad pequeña.

**El acomodo gana cuando hay tiempo.** Los átomos e iones de la superficie pueden moverse a sitios mejor enlazados. Si el siguiente ion llega cuando el anterior ya se acomodó, la superficie se cura sola. La carga rápida quita ese tiempo.

**Quedarse sin iones.** A corriente alta, el electrolito junto al ánodo se vacía de iones de litio más rápido de lo que la difusión lo rellena. Cuando la concentración en la superficie llega a cero, solo siguen creciendo las puntas que alcanzan electrolito más fresco. El tiempo que esto tarda es el **tiempo de Sand**, tema de la lección intermedia.

**Por qué importa.**
- Las ramas tienen mucha superficie, y cada superficie nueva forma SEI nueva, que consume litio y electrolito.
- Las ramas delgadas pueden romperse y volverse "litio muerto", que ya no guarda carga.
- Una rama que atraviesa el separador pone en cortocircuito la celda, lo que es un riesgo de seguridad.

## Code

Dos modelos clásicos de red capturan la diferencia. En el modelo *relaxed* (relajado), cada átomo se mueve a la columna cercana más baja, como en el panel izquierdo. En el modelo *ballistic* (balístico), cada átomo se pega al primer contacto, incluso en el costado de un vecino más alto, como en el panel derecho. Los comentarios del código están en inglés.

{{example:deposition_roughness.py}}

## Example

```text
relaxed   mean height  20.0  roughness  0.8  tallest 22
ballistic mean height  37.4  roughness  3.4  tallest 47
```

Los mismos 2000 átomos dan dos depósitos muy distintos. El balístico es casi el doble de alto, porque atrapa espacio vacío, y cuatro veces más rugoso. Un depósito poroso y alto es justo lo que hace que los ánodos de litio metálico pierdan capacidad y corran riesgo de cortocircuito.

Pruébalo: pon `reach=0` en el modelo relajado para que los átomos no puedan moverse. ¿Cómo cambia la rugosidad al agregar más átomos?
