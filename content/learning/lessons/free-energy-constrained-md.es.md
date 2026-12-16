---
title: "Barreras de energía libre con dinámica molecular restringida"
summary: "Cómo elegir una coordenada de reacción, correr una serie de simulaciones restringidas, convertir la fuerza media de restricción en un perfil de energía libre por integración termodinámica y ponerle a la barrera una barra de error honesta."
objectives:
  - Definir un potencial de fuerza media y la energía libre a lo largo de una coordenada restringida.
  - Preparar una serie de ventanas restringidas a lo largo de una coordenada de reacción.
  - Integrar fuerzas medias en un perfil con la regla del trapecio.
  - Estimar el error de cada ventana con promedios por bloques y propagarlo a la barrera.
  - Enumerar las comprobaciones que hacen confiable una barrera calculada.
assumptions:
  - La coordenada de reacción describe bien el proceso; los movimientos lentos ocultos se discuten pero no se modelan.
  - Las ventanas se muestrean de forma independiente, así que sus errores no están correlacionados.
  - Los datos de fuerza del ejemplo son sintéticos, generados alrededor de un perfil conocido.
---

## Concept

Muchos procesos de interfaz tienen barreras de unas décimas de electronvolt: un ion de litio que deja su capa de disolvente para entrar en una interfase, un enlace que se rompe en una molécula sobre una superficie, un átomo de metal que se disuelve de un catalizador. Una simulación ab initio simple de decenas de picosegundos casi nunca las cruza. La dinámica molecular restringida cambia la espera por una serie de simulaciones en las que una **coordenada de reacción** ξ elegida se mantiene en valores fijos, las **ventanas**. En cada ventana, la fuerza promedio necesaria para sostener la coordenada es la pendiente de la energía libre en ese punto. Integrar las pendientes da todo el perfil.

Explora cómo afectan el resultado el número de ventanas y el ruido en cada una:

{{widget:free-energy-lab}}

## Theory

**Qué se calcula.** La energía libre a lo largo de ξ es

$$
A(\xi) = -k_B T \ln P(\xi) + \text{const},
$$

donde P(ξ) es la probabilidad de encontrar el sistema en ξ. Su derivada es menos la fuerza media a lo largo de ξ.

**La fuerza de restricción.** Mantener ξ fija durante la dinámica (con SHAKE o RATTLE) requiere una fuerza de restricción, dada por un multiplicador de Lagrange λ en cada paso. En el ensamble de *blue moon*, la fuerza media se obtiene de un promedio ponderado de λ, con correcciones que dependen de cómo se define ξ (Carter et al. 1989; Sprik y Ciccotti 1998). Para una distancia simple entre dos átomos el factor de ponderación es constante, y el promedio temporal de la fuerza de restricción da dA/dξ directamente.

**Dos perfiles fáciles de confundir.** Para una distancia r, la energía libre A(r) de la coordenada restringida y el potencial de fuerza media radial w(r), el que se relaciona con g(r), difieren por un término entrópico: w(r) = A(r) + 2k_BT ln r. Ese término cambia la forma del perfil, así que siempre indica cuál reportas.

**Integración termodinámica.** Con ventanas en ξ₀ < ξ₁ < … < ξₙ y fuerzas medias fᵢ,

$$
A(\xi_k) - A(\xi_0) = -\sum_{i=1}^{k} \frac{\xi_i - \xi_{i-1}}{2}\,(f_i + f_{i-1}).
$$

**Errores.** La fuerza en una ventana está muy correlacionada de un paso al siguiente, así que el error estándar ingenuo, σ/√N, es demasiado pequeño. Divide la serie en bloques más largos que el tiempo de correlación y usa en su lugar la dispersión de los promedios de bloque. A(ξₖ) es una suma ponderada de las fuerzas de las ventanas (peso Δξ/2 en los dos extremos y Δξ en el interior), así que su varianza es la suma de los pesos al cuadrado por los errores de ventana al cuadrado. Por eso los errores se acumulan a lo largo del camino.

**Elegir la coordenada y las ventanas.**
- La coordenada debe separar reactivo, estado de transición y producto. Una distancia suele funcionar para disociación o desolvatación; un número de coordinación puede describir un cambio de capa.
- Separa las ventanas 0.1–0.2 Å en una distancia, y más juntas cerca de la cima, donde la fuerza cambia más rápido.
- En cada ventana, descarta una parte de equilibrado y luego muestrea varios picosegundos. Comprueba la convergencia comparando la primera y la segunda mitad.
- Cuidado con las **barreras ocultas**: un movimiento lento que la coordenada no describe, como una molécula de disolvente que tiene que salir primero. Un perfil que depende de la dirección del barrido es una señal de alerta.

**Una receta para una corrida ab initio.** Empieza cada ventana desde el final de la anterior. En VASP, por ejemplo, las restricciones se definen en un archivo ICONST y las cantidades de *blue moon* pueden escribirse en cada paso (la etiqueta LBLUEOUT); otros códigos tienen opciones equivalentes. Revisa el manual de la versión que uses, porque los nombres y los formatos de salida cambian. Guarda la fuerza de restricción de cada paso, no solo su promedio, para poder calcular después los errores por bloques.

## Code

El programa genera una serie de fuerzas correlacionadas para cada una de once ventanas alrededor de un perfil conocido, estima cada fuerza media y su error por bloques, y las integra. Los comentarios del código están en inglés.

{{example:thermodynamic_integration.py}}

## Example

```text
window 2.0 A: mean force +0.014 eV/A, naive error 0.013, block error 0.092
window 3.0 A: mean force -0.011 eV/A, naive error 0.012, block error 0.045
barrier 0.470 +/- 0.032 eV at 3.0 A (exact 0.450 eV at 3.0 A)
end point +0.016 +/- 0.046 eV (exact 0.000 eV)
```

Los errores ingenuos son de cuatro a siete veces más pequeños que los errores por bloques: con datos correlacionados harían que el resultado pareciera mucho más preciso de lo que es. Con los errores por bloques, la barrera (0.470 ± 0.032 eV) y el punto final coinciden con los valores exactos dentro de su incertidumbre.

Pruébalo tú: reduce a la mitad el número de muestras por ventana. ¿Cuánto crece el error de la barrera y es eso lo que predice 1/√N?
