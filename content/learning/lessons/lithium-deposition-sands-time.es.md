---
title: "Cuando el depósito de litio se vuelve disparejo: el tiempo de Sand"
summary: "Cómo la carga rápida vacía el electrolito junto a un ánodo de litio, la corriente límite de una celda y por qué el momento del agotamiento importa para el crecimiento dendrítico."
objectives:
  - Calcular el tiempo de Sand para una corriente, una concentración y un número de transferencia dados.
  - Calcular la corriente límite de una celda y decidir si el agotamiento puede ocurrir.
  - Comprobar si se cumple la suposición semiinfinita detrás del tiempo de Sand.
  - Relacionar el agotamiento en la superficie con el cambio de crecimiento musgoso a dendrítico.
assumptions:
  - Un electrolito binario (una sola sal), con transporte solo por difusión y migración, sin convección.
  - El tiempo de Sand supone difusión semiinfinita, válida mientras sqrt(D t) sea menor que la separación entre electrodos.
  - Los parámetros del electrolito del ejemplo son valores ilustrativos, no mediciones.
---

## Concept

Cuando se carga un ánodo de litio, el Li⁺ se retira del electrolito que está junto a él y se deposita como metal. La difusión y la migración traen iones nuevos desde el volumen. A corriente baja alcanzan a reponerlos. A corriente alta no pueden, y la concentración en la superficie baja.

Si llega a cero, el depósito ya no puede alimentarse de manera pareja. Los iones llegan entonces primero a las puntas de las protuberancias y el crecimiento se vuelve rápido y ramificado. El momento en que la superficie se queda sin iones es el tiempo de Sand.

## Theory

**Tiempo de Sand.** Para un electrolito binario de concentración c₀ y coeficiente de difusión ambipolar D, a densidad de corriente J:

t_Sand = π D (z c₀ F)² / (4 (J t_a)²)

Aquí t_a = 1 − t₊ es el número de transferencia del anión y F es la constante de Faraday. El tiempo cae con el cuadrado de la corriente. La carga que pasa antes del agotamiento, J · t_Sand, cae como 1/J.

**Corriente límite.** En una celda con electrodos separados una distancia L, solo existe un estado estacionario por debajo de

J_lim = 2 z c₀ F D / (t_a L)

Por debajo de J_lim, la concentración en la superficie se estabiliza por encima de cero y el tiempo de Sand nunca llega. Por encima, el agotamiento es seguro.

**Comprobar la suposición.** El tiempo de Sand supone que la zona empobrecida es más delgada que la celda. Compara √(D t_Sand) con L. En una celda con un separador delgado, √(D t) supera pronto a L, y la corriente límite es la mejor guía.

**Lo que el agotamiento significa para el crecimiento.** Los experimentos en celdas capilares muestran que el litio primero crece como un depósito musgoso desde sus raíces. Después del tiempo de Sand, cambia a un crecimiento rápido por las puntas. Pero el crecimiento musgoso no es inofensivo: acumula litio poroso de gran superficie y consume electrolito a través de la SEI.

**Subir el número de transferencia.** Un t₊ más alto baja t_a y retrasa el agotamiento. Los electrolitos con un número de transferencia del catión cercano a uno, como los conductores de un solo ion, evitan por completo el gradiente de concentración.

## Code

Los comentarios del código están en inglés.

{{example:sands_time.py}}

## Example

Para un electrolito de carbonatos ilustrativo de 1 M en una celda con una separación de 1 mm, el programa imprime:

```text
limiting current for a 1000 um gap: 8.9 mA/cm2
J =  1.0 mA/cm2: below the limiting current, the surface never runs out of Li+
J =  3.0 mA/cm2: below the limiting current, the surface never runs out of Li+
J = 10.0 mA/cm2: Sand's time    519 s, 1.44 mAh/cm2 (~7.0 um of Li), diffusion length 395 um
J = 30.0 mA/cm2: Sand's time     58 s, 0.48 mAh/cm2 (~2.3 um of Li), diffusion length 132 um
```

Por encima de la corriente límite, triplicar la corriente reduce el tiempo de Sand nueve veces y la capacidad depositada tres veces. Las dos longitudes de difusión son más cortas que la separación de 1 mm, así que la suposición semiinfinita se cumple.

Explora el perfil de concentración detrás de estos números. Cambia la corriente, la concentración, el coeficiente de difusión y el número de transferencia, y observa cómo la concentración en la superficie llega a cero en el tiempo de Sand:

{{widget:lithium-deposition-lab}}

Pruébalo tú: repite el cálculo para un separador de 25 µm. ¿Cuál es ahora la corriente límite y qué dice eso sobre el agotamiento en una celda de botón?
