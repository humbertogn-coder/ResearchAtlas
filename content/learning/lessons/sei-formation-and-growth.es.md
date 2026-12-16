---
title: "Cómo se forma la SEI y por qué sigue creciendo"
summary: "Por qué los electrolitos se descomponen sobre un ánodo de bajo potencial, por qué la capa de productos debería detener su propio crecimiento y dos estimaciones que muestran por qué muchas veces no lo hace."
objectives:
  - Explicar cuándo se reduce un componente del electrolito en un ánodo.
  - Describir qué hace pasivante a una interfase y qué debe seguir dejando pasar.
  - Estimar qué tan rápido cae el efecto túnel de los electrones con el grosor de la película.
  - Distinguir el crecimiento limitado por difusión del limitado por reacción en datos de grosor.
assumptions:
  - La película se trata como una barrera rectangular uniforme para los electrones, con una sola altura de barrera.
  - Las leyes de crecimiento suponen un solo proceso limitante en todo el intervalo de tiempo.
  - Los datos de grosor del ejemplo son sintéticos y solo ilustran el ajuste.
---

## Concept

Un ánodo de litio metálico o de grafito trabaja a potenciales en los que la mayoría de los electrolitos no son estables. Las moléculas de disolvente, los aniones de la sal y los aditivos toman electrones del ánodo y se descomponen. Sus productos sólidos se quedan en la superficie. Esta capa es la interfase sólido-electrolito (SEI).

Una buena SEI es una paradoja. Debe dejar pasar los iones de litio, o la batería deja de funcionar. Debe bloquear los electrones, o el electrolito sigue descomponiéndose. Cuando hace ambas cosas, protege la celda. Cuando deja pasar algunos electrones, o se agrieta, sigue creciendo. Cada capa nueva consume litio y electrolito, así que la capacidad se pierde.

## Theory

**Cuándo ocurre la reducción.** Un componente se reduce cuando el potencial del electrodo está por debajo de su potencial de reducción. Los disolventes de carbonato comunes se reducen alrededor de 1 V frente a Li/Li⁺, según la molécula y su entorno. El litio metálico está a 0 V, así que todos los electrolitos comunes se reducen sobre él.

**Qué se forma.** La reducción da productos inorgánicos, como LiF, Li₂O y Li₂CO₃, y orgánicos, como carbonatos de alquilo de litio y oligómeros. Cuáles dominan depende de qué llega primero a la superficie. Los aniones que están en la capa de solvatación del Li⁺ tienden a dar capas inorgánicas ricas en LiF. El disolvente libre tiende a dar capas orgánicas.

**Por qué el crecimiento debería detenerse.** Los electrones cruzan una película aislante delgada por efecto túnel. El efecto túnel cae de forma exponencial con el grosor: la transmisión es aproximadamente exp(−2κd), con κ = √(2mφ)/ħ para una barrera de altura φ. Unos pocos nanómetros bastan para que el túnel directo sea despreciable.

**Por qué muchas veces no se detiene.**
- Los electrones también pueden viajar por defectos y por fases que conducen electrones.
- Las especies reducidas pueden llevar electrones más lejos: aniones radicales, o litio neutro que se difunde a través de la película.
- Los electrodos que cambian de volumen, como el silicio y el litio metálico, agrietan la película y exponen superficie fresca.

**Leyes de crecimiento.** Si el paso limitante es el transporte a través de la película, la velocidad de crecimiento cae como 1/L. Al integrar dL/dt = k/L se obtiene L = √(2kt): el grosor crece con la raíz cuadrada del tiempo. Si en cambio limita una reacción superficial, la velocidad es constante y el grosor crece linealmente. Graficar el grosor o la capacidad perdida frente a √t es una prueba rápida.

**Cómo ayudan las simulaciones.**
- La DFT da energías y barreras de reducción de moléculas individuales sobre superficies modelo.
- La AIMD sigue los primeros pasos de descomposición en una interfase durante picosegundos.
- Los modelos de Monte Carlo cinético y de mesoescala siguen el crecimiento durante tiempos mucho más largos.
- Los modelos de continuo conectan el crecimiento con la pérdida de capacidad.

Ningún método por sí solo cubre todo el proceso.

## Code

Los comentarios del código están en inglés.

{{example:sei_growth.py}}

## Example

El programa primero estima el efecto túnel a través de películas cada vez más gruesas. Después ajusta datos sintéticos de grosor con las dos leyes de crecimiento:

```text
barrier 2.0 eV: kappa = 7.25 /nm
  film 0.5 nm -> tunneling factor 7.1e-04
  film 1.0 nm -> tunneling factor 5.1e-07
  film 2.0 nm -> tunneling factor 2.6e-13
  film 3.0 nm -> tunneling factor 1.3e-19
barrier 3.0 eV: kappa = 8.87 /nm
  film 0.5 nm -> tunneling factor 1.4e-04
  film 1.0 nm -> tunneling factor 2.0e-08
  film 2.0 nm -> tunneling factor 3.8e-16
  film 3.0 nm -> tunneling factor 7.5e-24
L = k sqrt(t): k = 1.80 nm/h^0.5, rms = 0.10 nm
L = k t:       k = 0.302 nm/h,     rms = 1.98 nm
```

Cada nanómetro adicional reduce el efecto túnel entre seis y ocho órdenes de magnitud. Según esta estimación, el crecimiento por túnel directo debería detenerse en unos pocos nanómetros. Las capas reales muchas veces miden decenas de nanómetros, así que debe existir otro camino para los electrones.

La ley de raíz cuadrada ajusta los datos sintéticos veinte veces mejor que la ley lineal. Con datos reales, un buen ajuste con √t apunta a un crecimiento limitado por transporte, pero no dice qué especie se transporta.

Explora las dos estimaciones de forma interactiva. Mueve la altura de la barrera y observa cuántos órdenes de magnitud quita un nanómetro. Después cambia el eje de la gráfica de crecimiento a √t: el crecimiento limitado por transporte se vuelve una recta.

{{widget:sei-growth-lab}}

Pruébalo tú: ¿qué grosor debe tener una película con una barrera de 2 eV para que el factor de túnel baje a 10⁻¹⁰?
