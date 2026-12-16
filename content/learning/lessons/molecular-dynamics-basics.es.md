---
title: "Dinámica molecular, cuadro por cuadro"
summary: "Observa el ciclo de cuatro pasos que todo programa de dinámica molecular repite millones de veces, mira qué cambia cuando las fuerzas salen de los electrones y descubre por qué el paso de tiempo debe ser tan pequeño."
objectives:
  - Nombrar los cuatro pasos del ciclo de la dinámica molecular.
  - Explicar en una oración la diferencia entre la MD clásica y la MD ab initio (AIMD).
  - Explicar por qué el paso de tiempo debe ser mucho más corto que la vibración más rápida.
  - Explicar por qué la AIMD llega solo a picosegundos y la MD clásica a nanosegundos.
assumptions:
  - La animación usa discos de Lennard-Jones en unidades reducidas; la razón de costo de 1000 es ilustrativa.
  - El código trata un enlace como un resorte armónico.
---

## Concept

La dinámica molecular (MD) hace una película de los átomos. No adivina la película: la calcula, un pequeñísimo paso de tiempo a la vez, a partir de las fuerzas entre los átomos y la ley de Newton.

Mira el ciclo en acción y cambia de dónde salen las fuerzas:

{{widget:md-loop}}

1. **Posiciones.** Se parte de dónde está cada átomo.
2. **Fuerzas.** Se calcula la fuerza sobre cada átomo (flechas naranjas).
3. **Velocidades.** Las fuerzas cambian las velocidades: F = m a.
4. **Mover.** Cada átomo avanza un paso pequeño Δt y se vuelve al paso 1.

La gráfica muestra la energía total. En una buena simulación se queda plana, porque nada agrega ni quita energía. Sube el paso de tiempo a 0.02 o más y mira cómo se desvía y luego explota.

## Theory

**De dónde salen las fuerzas.** Es la única diferencia entre los dos tipos de MD:
- En la **MD clásica**, las fuerzas salen de un *campo de fuerza*, una fórmula ajustada de antemano. Es rápida, así que las simulaciones llegan a nanosegundos y a millones de átomos. Pero en general los enlaces no pueden romperse.
- En la **MD ab initio (AIMD)**, las fuerzas salen de resolver los electrones en cada paso, normalmente con teoría del funcional de la densidad. Los enlaces pueden formarse y romperse, y la carga puede moverse. Por eso se usa AIMD para ver cómo se descompone un electrolito sobre una superficie de litio. El precio es unas mil veces más cómputo por paso, así que la AIMD suele llegar solo a decenas de picosegundos y a unos cientos de átomos.

**Por qué el paso es tan pequeño.** El ciclo supone que las fuerzas casi no cambian durante un paso. El movimiento más rápido en la mayoría de los sistemas es la vibración de un enlace con hidrógeno, con un periodo de unos 9 femtosegundos (fs). Para seguirlo, un paso debe ser una fracción pequeña de ese periodo: lo típico es de 0.5 a 1 fs. Con pasos demasiado grandes los átomos se pasan de largo, la energía se desvía y la simulación explota.

**Lo que cuesta un paso.** Un nanosegundo a 1 fs por paso son un millón de pasos. En MD clásica eso es rutina. En AIMD, donde cada paso puede tardar decenas de segundos, está muy lejos de alcanzarse; por eso los estudios con AIMD se concentran en los primeros eventos, los rápidos, de una interfase.

## Code

El programa corre el ciclo sobre un solo enlace O–H, tratado como un resorte, y reporta cuánto se desvía la energía con varios pasos de tiempo. Los comentarios del código están en inglés.

{{example:md_loop_basics.py}}

## Example

```text
O-H period: 9.0 fs
dt = 0.25 fs (36.1 steps per period): largest energy error 0.8%
dt = 0.50 fs (18.0 steps per period): largest energy error 3.0%
dt = 1.00 fs ( 9.0 steps per period): largest energy error 12.1%
dt = 2.00 fs ( 4.5 steps per period): largest energy error 48.6%
dt = 3.00 fs ( 3.0 steps per period): blows up
```

Con 18 pasos por periodo o más, la energía se mantiene dentro de unos pocos por ciento. Con menos de unos tres pasos por periodo, el integrador se vuelve inestable. Por eso las simulaciones con hidrógeno usan 0.5 fs, o cambian el hidrógeno por deuterio, más pesado, para que 1 fs sea seguro.

Pruébalo: cambia el número de onda a 400 cm⁻¹, típico de una vibración Li–O. ¿Qué tan grande puede ser ahora el paso de tiempo?
