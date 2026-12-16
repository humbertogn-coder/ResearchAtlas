---
title: "Transferencia electrónica y saltos: la teoría de Marcus"
summary: "Cómo la energía de reorganización, la fuerza impulsora y el acoplamiento electrónico fijan la velocidad de una transferencia electrónica, y cómo las velocidades de salto se vuelven un coeficiente de difusión y una movilidad."
objectives:
  - Calcular una energía de activación y una velocidad de Marcus a partir de la energía de reorganización, la fuerza impulsora y el acoplamiento.
  - Explicar la región invertida.
  - Convertir velocidades de salto en un coeficiente de difusión y, con la relación de Einstein, en una movilidad.
  - Decir qué cambia cuando el acoplamiento es fuerte y la carga se mueve en bandas.
assumptions:
  - Transferencia no adiabática, con un acoplamiento pequeño comparado con kT y con la energía de reorganización.
  - Tratamiento clásico de las vibraciones que se reorganizan; se ignoran los modos cuánticos.
  - Saltos entre sitios equivalentes a una distancia fija; los valores del ejemplo son ilustrativos.
---

## Concept

Cuando un electrón pasa de una molécula o de un sitio metálico a otro, los átomos alrededor de ambos sitios deben ajustarse a la nueva carga. Los enlaces se alargan o se acortan y los dipolos del disolvente giran. El electrón solo puede saltar cuando el movimiento térmico lleva a los dos sitios a una configuración en la que ambos estados de carga tienen la misma energía.

La teoría de Marcus convierte esta imagen en una velocidad. Se aplica a la transferencia electrónica en disolución, en electrodos y en sólidos donde las cargas saltan de sitio en sitio. Algunos ejemplos son los óxidos de valencia mixta, los semiconductores orgánicos y los materiales redox que se usan en dispositivos de memoria electroquímica.

## Theory

**Dos parábolas.** La energía libre de los estados inicial y final se dibuja como dos parábolas a lo largo de una coordenada de reacción. La energía de reorganización λ es la energía necesaria para deformar el estado inicial hasta la geometría de equilibrio del estado final sin transferir el electrón. ΔG es la fuerza impulsora. Las parábolas se cruzan a una energía de activación

ΔG‡ = (ΔG + λ)² / (4λ)

Para un autointercambio (ΔG = 0), la barrera es λ/4.

**La velocidad.** Cuando el acoplamiento electrónico H entre los sitios es débil, la velocidad es

k = (2π/ħ) |H|² (4πλk_BT)^(−1/2) exp(−(ΔG + λ)² / (4λk_BT))

El acoplamiento fija el prefactor. La energía de reorganización y la fuerza impulsora fijan el exponente.

**La región invertida.** La velocidad crece conforme la reacción va más cuesta abajo, hasta ΔG = −λ. Más allá, vuelve a caer. Esta predicción contraintuitiva se confirmó después con experimentos.

**De los saltos al transporte.** Para saltos de longitud r con velocidad k hacia cada uno de N vecinos equivalentes en d dimensiones:
- El coeficiente de difusión es D = N k r² / (2d).
- La relación de Einstein da la movilidad, μ = eD / (k_BT).

Las movilidades por saltos son pequeñas, típicamente menores de 1 cm²/(V·s), y aumentan con la temperatura.

**Cuando la imagen falla.** Si el acoplamiento es comparable con λ, la carga se reparte sobre muchos sitios y se mueve en bandas. La movilidad es entonces más alta y disminuye con la temperatura.

**De dónde salen los números.**
- λ sale de energías de DFT de cada estado de carga en ambas geometrías.
- H sale del desdoblamiento de orbitales en un dímero, o de cálculos de DFT restringida.
- ΔG sale de las energías libres de los dos estados, incluido el entorno.

## Code

Los comentarios del código están en inglés.

{{example:marcus_hopping.py}}

## Example

Con un acoplamiento ilustrativo de 10 meV y una energía de reorganización de 0.4 eV a temperatura ambiente, el programa imprime:

```text
self-exchange (dG = 0): barrier 0.100 eV, k = 5.42e+10 1/s
hopping 0.5 nm in 1D: D = 1.35e-08 m2/s, mobility = 5.3e-03 cm2/(V s)
driving force and rate (lambda = 0.4 eV):
  dG = +0.0 eV -> k = 5.42e+10 1/s
  dG = -0.2 eV -> k = 1.00e+12 1/s
  dG = -0.4 eV -> k = 2.66e+12 1/s
  dG = -0.6 eV -> k = 1.00e+12 1/s
  dG = -0.8 eV -> k = 5.42e+10 1/s
```

La velocidad es máxima en ΔG = −λ y es simétrica alrededor de ese punto. Una reacción el doble de cuesta abajo que el óptimo es tan lenta como un autointercambio. La movilidad es típica del transporte por saltos.

Explora la curva completa de velocidad. Cambia la energía de reorganización, el acoplamiento y la temperatura, y sigue la región invertida conforme crece la fuerza impulsora:

{{widget:marcus-lab}}

Pruébalo tú: reduce a la mitad la energía de reorganización. ¿En qué factor cambia la velocidad de autointercambio y por qué importa mucho más que duplicar el acoplamiento?
