---
title: "La SEI: una capa protectora que se construye sola"
summary: "Observa cómo un ánodo se recubre con los productos de la descomposición del electrolito y por qué ese recubrimiento debería dejar de crecer, aunque muchas veces no lo hace."
objectives:
  - Describir con palabras cómo se forma la interfase sólido-electrolito (SEI) sobre un ánodo.
  - Explicar por qué una buena SEI bloquea los electrones pero deja pasar los iones de litio.
  - Nombrar dos razones por las que una SEI real sigue creciendo.
assumptions:
  - La animación usa una sola capa uniforme y unidades de ilustración, no grosores ni velocidades reales.
  - Cada electrón que logra pasar descompone exactamente una molécula.
---

## Concept

Un ánodo de litio metálico trabaja a un potencial en el que el electrolito no es estable. Los electrones salen del metal y reducen las moléculas de disolvente y los aniones de la sal que lo tocan. Los fragmentos que no se disuelven se quedan en la superficie como una película sólida y delgada: la **interfase sólido-electrolito**, o SEI (por sus siglas en inglés).

Presiona reproducir y observa tres cosas a la vez:

{{widget:sei-growth}}

- Los **puntos azules** son electrones que salen del metal. Al principio casi todos llegan al electrolito, y cada uno que llega rompe una molécula.
- Los **cuadros** son los productos sólidos. Se acumulan y la capa se hace más gruesa.
- Los **puntos morados** son iones de litio. Atraviesan la capa sin importar qué tan gruesa sea.

Conforme la capa engrosa, pasan menos electrones, así que el crecimiento se frena solo. La pequeña gráfica de la esquina lo muestra: empinada al principio y casi plana después.

## Theory

**Por qué la capa protege a la celda.** Una batería necesita que los iones de litio se muevan entre los electrodos y que los electrones vayan por el circuito externo. Una capa que deja pasar iones pero bloquea electrones es ideal: el electrolito deja de reaccionar y la celda sigue funcionando.

**Por qué el crecimiento se frena.** Los electrones cruzan una película aislante delgada por efecto túnel cuántico. La probabilidad de cruzar cae muy rápido con el grosor. En la animación, cada pequeño aumento de grosor divide esa probabilidad entre el mismo factor. Después de unos cuantos aumentos, casi ningún electrón pasa.

**Por qué no se detiene por completo.** Marca la casilla *El electrodo agrieta la capa* y vuelve a mirar:

- Los electrodos que se hinchan y se encogen al ciclar, como el litio metálico y el silicio, agrietan la capa y exponen metal fresco. El crecimiento vuelve a empezar en cada grieta.
- Las capas reales también tienen defectos y fases conductoras que dejan escapar algunos electrones. La animación mantiene una pequeña fuga, y por eso la capa nunca se detiene del todo.

Cada porción nueva de SEI consume litio y electrolito. Esa es una de las razones principales por las que las baterías pierden capacidad con el tiempo.

## Code

La animación usa este modelo. En cada paso salen algunos electrones del metal; cada uno cruza con probabilidad $e^{-L/\lambda}$ más una pequeña fuga, y cada cruce suma un poco al grosor $L$. Los comentarios del código están en inglés.

{{example:sei_toy_model.py}}

## Example

Al ejecutar el programa se imprime el grosor en algunos pasos, sin fuga y con fuga:

```text
leak 0.00 -> step 10: 2.70, step 50: 4.10, step 100: 4.80, step 200: 5.35, step 400: 6.15
leak 0.01 -> step 10: 2.80, step 50: 4.35, step 100: 5.55, step 200: 6.80, step 400: 9.00
```

Sin fuga, los primeros 10 pasos construyen casi la mitad de lo que construyen 400 pasos: la capa se frena sola. Con una fuga del 1 %, al final la capa sigue creciendo a un ritmo casi constante.

Cosas que puedes probar:

1. Cambia `decay_length` a 2. La capa tiene que ser el doble de gruesa para bloquear igual de bien a los electrones.
2. Usa `leak=0.05`. El crecimiento ya casi no se frena: así se ve una SEI pobre y con fugas.

La lección intermedia del mismo tema cambia estas unidades de ilustración por estimaciones reales del efecto túnel y por leyes de crecimiento.
