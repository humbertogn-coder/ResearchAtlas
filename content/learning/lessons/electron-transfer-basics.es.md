---
title: "Un electrón que salta entre dos sitios"
summary: "Observa cómo un electrón espera a que los átomos a su alrededor se reacomoden antes de poder saltar, y descubre por qué empujar más fuerte puede hacer el salto más lento."
objectives:
  - Explicar por qué una transferencia electrónica necesita que antes se reacomoden los átomos de alrededor.
  - Leer un diagrama de dos parábolas y encontrar el punto de cruce.
  - Predecir cómo cambian la velocidad la energía de reorganización y la fuerza impulsora.
  - Explicar con palabras la región invertida.
assumptions:
  - La animación usa una temperatura exagerada para que los saltos se vean en segundos.
  - Cada llegada al punto de cruce tiene la misma probabilidad de producir un salto (acoplamiento débil).
---

## Concept

Los electrones se mueven todo el tiempo entre moléculas, iones y sitios de los sólidos: en las baterías, en la catálisis y en los materiales que se desarrollan para la computación inspirada en el cerebro (neuromórfica), donde un dispositivo guarda información en qué tan fácil salta la carga. Un salto parece sencillo, pero tiene un detalle. Cuando el electrón cambia de lugar, los átomos alrededor de los dos sitios deben reacomodarse, y son mucho más lentos que el electrón. Así que el electrón espera hasta que el movimiento térmico, por casualidad, lleve a los átomos a un acomodo en el que saltar no cueste nada.

Míralo ocurrir:

{{widget:electron-hopping}}

- A la izquierda, el electrón (e⁻) está en el donador y de vez en cuando salta al aceptor.
- A la derecha, la bola muestra el acomodo de los átomos. Se agita sobre la curva del estado actual.
- El electrón solo puede saltar donde se cruzan las dos curvas. Ahí la energía es la misma antes y después del salto.

## Theory

**Dos parábolas.** La energía de cada estado, conforme se mueven los átomos, es aproximadamente una parábola. La curva de "electrón en el aceptor" está desplazada de lado, porque los átomos prefieren otro acomodo, y hacia arriba o hacia abajo por la **fuerza impulsora** ΔG.

**La energía de reorganización, λ.** Es la energía que costaría llevar a los átomos al acomodo final sin mover el electrón. Los reacomodos grandes, como un cambio importante en las longitudes de enlace o una capa de disolvente que debe reorientarse, significan un λ grande.

**La barrera.** El punto de cruce fija la barrera:

$$
\Delta G^\ddagger = \frac{(\Delta G + \lambda)^2}{4\lambda}
$$

Sin fuerza impulsora vale λ/4. Un ΔG más favorable (más negativo) la baja, hasta que desaparece en ΔG = −λ.

**La región invertida.** Lleva ΔG a valores todavía más negativos y el cruce sube por el otro lado: la barrera vuelve a crecer y el salto se vuelve *más lento*. Esta predicción sorprendente de la teoría de Marcus se confirmó después con experimentos. Mueve la fuerza impulsora por debajo de −λ en la animación para ver cómo el punto de cruce vuelve a subir.

## Code

El programa calcula la barrera y la velocidad relativa a un salto sin barrera para varias fuerzas impulsoras. Los comentarios del código están en inglés.

{{example:hopping_barrier.py}}

## Example

```text
reorganization energy 0.6 eV
  dG = +0.0 eV: barrier 0.150 eV, relative rate 2.91e-03
  dG = -0.3 eV: barrier 0.037 eV, relative rate 2.32e-01
  dG = -0.6 eV: barrier 0.000 eV, relative rate 1.00e+00
  dG = -0.9 eV: barrier 0.038 eV, relative rate 2.32e-01
  dG = -1.2 eV: barrier 0.150 eV, relative rate 2.91e-03
```

La velocidad es máxima en ΔG = −λ y cae de forma simétrica a ambos lados: un salto con ΔG = −1.2 eV es tan lento como uno sin fuerza impulsora. (Las dos barreras intermedias valen 0.0375 eV; se imprimen distinto solo por el redondeo.)

Pruébalo: con λ = 1.0 eV, ¿qué fuerza impulsora da el salto más rápido y cuánto más lento es un autointercambio (ΔG = 0)?
