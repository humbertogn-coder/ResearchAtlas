---
title: "De un enlace que vibra a un pico"
summary: "Observa cómo vibra un enlace, cómo se traza su longitud en el tiempo y cómo un espectro convierte ese vaivén en un pico cuya posición dice de qué enlace se trata."
objectives:
  - Explicar qué representa un pico en un espectro vibracional.
  - Predecir cómo se mueve un pico cuando un enlace se vuelve más rígido o un átomo más pesado.
  - Explicar por qué los espectros simulados se usan para identificar especies vistas en experimentos.
assumptions:
  - Cada enlace se trata como un resorte armónico con una constante de fuerza fija.
  - Los anchos de pico de la animación son ilustrativos.
---

## Concept

Todo enlace químico vibra, un poco como dos bolas unidas por un resorte. Los espectrómetros infrarrojo y Raman miden las frecuencias de esas vibraciones. Una simulación puede calcular lo mismo, y comparar ambas cosas es una de las formas más directas de comprobar que la simulación describe lo que ve el experimento.

Juega con un enlace:

{{widget:vibration-spectrum}}

- A la izquierda vibra un enlace O–H, unas diez billones de veces más lento para que puedas verlo.
- Arriba a la derecha se traza su longitud en el tiempo: una onda regular.
- Abajo a la derecha, el **espectro** responde una pregunta: ¿qué frecuencias hay en esa onda? Una vibración da un pico.

Cambia H por D (deuterio, el doble de pesado) y el pico baja. Haz el enlace más rígido y sube. Marca *Agregar una vibración más lenta*: la traza se ve revuelta, pero el espectro separa las dos vibraciones con claridad.

## Theory

**Rigidez y masa.** Un resorte vibra más rápido cuando es más rígido y más lento cuando las masas son más pesadas. Para un enlace, la frecuencia se da normalmente como número de onda, en cm⁻¹:

$$
\tilde\nu = \frac{1}{2\pi c}\sqrt{\frac{k}{\mu}}
$$

donde k es la rigidez del enlace y μ = m₁m₂/(m₁+m₂) es la masa reducida de los dos átomos.

**Huellas digitales.** Cada tipo de enlace tiene un intervalo típico: el estiramiento O–H cerca de 3700 cm⁻¹, el C=O cerca de 1700–1800 cm⁻¹, los enlaces de átomos más pesados en unos cientos. La posición de un pico dice qué enlaces hay, y los pequeños corrimientos dicen qué los rodea, por ejemplo si el oxígeno de un carbonilo está unido a un ion de litio.

**De una simulación a un espectro.** Una trayectoria de dinámica molecular contiene a la vez todas las vibraciones de todos los átomos. Una herramienta matemática, la transformada de Fourier, ordena ese movimiento por frecuencia, igual que el panel del espectro lo hace con un enlace. La lección intermedia lo hace con la función de autocorrelación de velocidades de una trayectoria y muestra cómo la duración de la simulación limita qué tan finos pueden ser los picos.

**Por qué ayudan los isótopos.** Cambiar H por D cambia la masa pero no la química. Un pico que se mueve en la proporción esperada, unos 1.37 para O–H, debe pertenecer a un enlace con ese hidrógeno. Simulaciones y experimentos usan este truco para asignar picos.

## Code

El programa calcula el número de onda armónico de algunos enlaces a partir de su rigidez y sus masas. Los comentarios del código están en inglés.

{{example:bond_frequency.py}}

## Example

```text
O-H: k =  760 N/m, mu = 0.948 amu ->   3688 cm^-1
O-D: k =  760 N/m, mu = 1.789 amu ->   2685 cm^-1
C=O: k = 1200 N/m, mu = 6.861 amu ->   1723 cm^-1
C-O: k =  500 N/m, mu = 6.861 amu ->   1112 cm^-1
O-H / O-D ratio: 1.373
```

La misma rigidez da 3688 cm⁻¹ con hidrógeno y 2685 cm⁻¹ con deuterio. Un enlace doble (C=O) es más rígido que uno sencillo (C–O), así que su pico está más alto. Los enlaces reales no son resortes perfectos, por lo que los valores medidos difieren algo, pero las tendencias se mantienen.

Pruébalo: ¿qué constante de fuerza pondría un pico C=O en 1650 cm⁻¹, como puede ocurrir cuando su oxígeno se une a un ion de litio?
