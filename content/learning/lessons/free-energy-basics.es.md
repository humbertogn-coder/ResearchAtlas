---
title: "Barreras que las simulaciones casi nunca cruzan"
summary: "Mira por qué una simulación simple casi nunca ve una reacción con barrera, y cómo sostener el sistema en una serie de puntos del camino y medir con qué fuerza empuja de regreso reconstruye todo el perfil de energía libre."
objectives:
  - Explicar qué muestra un perfil de energía libre a lo largo de una coordenada de reacción.
  - Explicar por qué los eventos raros quedan fuera del alcance de la dinámica molecular simple.
  - Describir con palabras cómo las simulaciones restringidas y la integración termodinámica reconstruyen un perfil.
assumptions:
  - El perfil de la animación es un doble pozo modelo con la barrera dada en unidades de kT.
  - La estimación del tiempo de espera usa una sola frecuencia de intento de 10¹³ por segundo.
---

## Concept

Muchas preguntas sobre interfaces son preguntas sobre barreras. ¿Qué tan difícil es que un ion de litio se quite su capa de disolvente? ¿Que una molécula se rompa sobre una superficie? ¿Que un átomo de metal se disuelva de un catalizador? La respuesta es un **perfil de energía libre**: la energía libre a lo largo de un camino, la **coordenada de reacción**, del reactivo al producto. El punto más alto es la barrera.

Prueba las dos estrategias:

{{widget:free-energy-landscape}}

- **Esperar a que cruce.** La bola azul es el sistema, sacudido por el movimiento térmico. Con una barrera pequeña salta de un lado a otro. Sube la barrera a 8 kT o más y casi nunca cruza: una simulación simple no mostraría ninguna reacción.
- **Jalar ventana por ventana.** Ahora la coordenada de reacción se mantiene fija en una serie de puntos, las **ventanas**. En cada una la simulación mide la fuerza promedio con que el sistema empuja de regreso (flecha naranja). Sumar fuerza por distancia, ventana tras ventana, reconstruye todo el perfil, barrera incluida (puntos naranjas).

## Theory

**Por qué esperar no funciona.** La probabilidad de cruzar una barrera ΔF cae como e^(−ΔF/kT). A temperatura ambiente kT vale 0.026 eV. Una barrera de 0.5 eV equivale a unos 19 kT; con una frecuencia de intento típica, el sistema cruza una vez cada decenas de microsegundos. Una simulación ab initio llega a decenas de picosegundos: un millón de veces menos.

**Sostener la coordenada.** En una simulación restringida, la coordenada elegida, por ejemplo una distancia entre dos átomos, se mantiene fija mientras todo lo demás se mueve con libertad. El sistema intenta regresar la coordenada hacia menor energía libre, así que la restricción tiene que empujar. El promedio de esa fuerza es la pendiente del perfil en ese punto.

**De las pendientes al perfil.** Si conoces la pendiente en muchos puntos, puedes sumar las pequeñas subidas y bajadas entre ellos para reconstruir la curva. Esto es la **integración termodinámica**. Más ventanas capturan mejor la forma de la cima; muestrear más tiempo en cada ventana reduce el ruido. La lección intermedia lo hace con las ecuaciones reales y con estimaciones de error.

**Otros métodos, la misma meta.** El muestreo de sombrilla usa resortes en vez de restricciones rígidas; la metadinámica va llenando los pozos con un sesgo para que el sistema escape. Todos cambian una espera larga por muchas simulaciones cortas y guiadas.

## Code

El programa estima cuánto esperaría una simulación simple para ver un cruce, con la teoría del estado de transición, y lo compara con una corrida ab initio de 50 ps. Los comentarios del código están en inglés.

{{example:rare_event_times.py}}

## Example

```text
barrier 0.1 eV ( 3.9 kT): one crossing every   4.79 ps =    0.0957 runs of 50 ps
barrier 0.2 eV ( 7.7 kT): one crossing every    229 ps =      4.58 runs of 50 ps
barrier 0.3 eV (11.6 kT): one crossing every     11 ns =       219 runs of 50 ps
barrier 0.5 eV (19.3 kT): one crossing every   25.1 µs =  5.02e+05 runs of 50 ps
barrier 0.8 eV (30.9 kT): one crossing every    2.75 s =   5.5e+10 runs of 50 ps
```

Hasta unos 0.2 eV, esperar funciona. Más allá de 0.3 eV no tiene caso: justo esas son las barreras que deciden la desolvatación, la descomposición y la disolución. Ahí las simulaciones restringidas se vuelven la herramienta indicada.

Pruébalo: a 330 K en vez de 300 K, ¿cuánto se acorta la espera para una barrera de 0.5 eV?
