---
title: "Quién recibe primero el electrón"
summary: "Baja el potencial de un ánodo y observa cómo las especies de un electrolito toman electrones una tras otra, en un orden que fijan sus potenciales de reducción."
objectives:
  - Explicar por qué bajar el potencial de un electrodo lo vuelve un donador de electrones más fuerte.
  - Predecir qué especie de un electrolito se reduce primero.
  - Explicar por qué los aditivos se diseñan para reducirse antes que el disolvente.
assumptions:
  - Cada especie toma un electrón a un solo potencial de reducción bien definido.
  - Las cuatro especies y sus potenciales son sintéticos.
---

## Concept

Cuando una batería se carga, su ánodo se lleva a potenciales cada vez más bajos. Bajar el potencial de un electrodo sube la energía de los electrones que tiene dentro. En algún momento tienen energía suficiente para saltar a las moléculas del electrolito. Cada molécula tiene su propio umbral: su **potencial de reducción**.

Presiona reproducir, o mueve tú el potencial:

{{widget:reduction-ladder}}

- La banda azul de la izquierda es el mar de electrones del ánodo. Su borde superior es el **nivel de Fermi**.
- Las líneas punteadas de la derecha son los niveles vacíos de cuatro especies: un anión de la sal, un aditivo y dos disolventes.
- Cuando el nivel de Fermi rebasa un nivel, un electrón salta y la especie se rompe.

El orden nunca cambia: la especie con el potencial de reducción más alto va primero.

## Theory

**El potencial y la energía del electrón van en sentidos opuestos.** Un potencial es una energía por unidad de carga, y los electrones son negativos. Así que un potencial de electrodo *más bajo* significa una energía del electrón *más alta*. Por eso el eje de la animación tiene 0 V arriba.

**La regla.** Una especie puede reducirse cuando el potencial del electrodo está por debajo de su potencial de reducción. Conforme el potencial baja, las especies se reducen en orden de potencial de reducción decreciente.

**Por qué importa el orden.** Los primeros productos cubren la superficie. Si bloquean los electrones, las especies que siguen en la escalera quedan protegidas. Esa es la idea de los **aditivos**: moléculas que se agregan en poca cantidad, elegidas para reducirse antes que el disolvente y que sus productos formen la primera capa protectora.

**Un atajo común y sus límites.** Muchas veces se comparan energías de orbitales, el LUMO de cada molécula, en vez de potenciales de reducción. Un LUMO bajo sugiere una reducción fácil, pero el potencial real también depende de cómo se relaja la molécula después de tomar el electrón y del disolvente que la rodea. La lección intermedia calcula los potenciales a partir de energías libres de reducción.

## Code

El programa baja el potencial del electrodo en pasos de 0.05 V y registra cuándo se reduce cada especie por primera vez. Los comentarios del código están en inglés.

{{example:reduction_sweep.py}}

## Example

```text
salt anion D  reduced once the electrode reaches 1.70 V (its potential: 1.70 V)
additive C    reduced once the electrode reaches 1.45 V (its potential: 1.45 V)
solvent B     reduced once the electrode reaches 0.85 V (its potential: 0.85 V)
solvent A     reduced once the electrode reaches 0.65 V (its potential: 0.65 V)
```

El litio metálico está a 0 V, por debajo de las cuatro. Sobre el litio todo puede reducirse; lo que decide la interfase es qué especie llega primero y qué tan bien sus productos bloquean al resto.

Pruébalo: dale al disolvente A un potencial de 1.60 V. ¿En qué lugar del orden queda ahora y qué significaría eso para el aditivo?
