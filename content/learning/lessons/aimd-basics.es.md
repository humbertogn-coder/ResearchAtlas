---
title: "Dinámica molecular ab initio: cuándo vale la pena el costo"
summary: "Qué cambia cuando las fuerzas salen de la estructura electrónica en cada paso, qué hace posible eso y cómo presupuestar una corrida antes de enviarla."
objectives:
  - Explicar en qué se distingue la dinámica molecular ab initio de la dinámica molecular clásica.
  - Decidir si una pregunta necesita ruptura de enlaces y efectos electrónicos, o tiempos más largos y celdas más grandes.
  - Estimar el tiempo simulado que puede alcanzar un presupuesto de cómputo.
assumptions:
  - Dinámica de Born–Oppenheimer, con los electrones convergidos al estado base en cada paso.
  - Núcleos clásicos, así que se ignoran los efectos cuánticos nucleares.
  - Los costos por paso del ejemplo son órdenes de magnitud ilustrativos, no mediciones de rendimiento.
---

## Concept

La dinámica molecular clásica necesita un campo de fuerza: una fórmula fija de cómo interactúan los átomos. Eso funciona mientras los enlaces se mantienen. Falla cuando el evento interesante es la química misma, como una molécula de disolvente que se descompone sobre una superficie reactiva.

La dinámica molecular ab initio (AIMD) elimina el campo de fuerza. En cada paso de tiempo, un cálculo de estructura electrónica, normalmente DFT, da las fuerzas sobre los núcleos. Los enlaces pueden romperse y formarse porque no se supuso nada de antemano sobre el enlace.

El precio es el costo. Cada paso es un cálculo completo de estructura electrónica, así que la AIMD llega a cientos de átomos y decenas de picosegundos donde un campo de fuerza llega a millones de átomos y microsegundos.

## Theory

**Dinámica de Born–Oppenheimer.** Los núcleos se mueven de forma clásica sobre la superficie de energía del estado base. En cada paso el problema electrónico se resuelve de manera autoconsistente, las fuerzas se obtienen de la densidad convergida y los núcleos avanzan con los mismos integradores que en la dinámica molecular clásica.

**Dinámica de Car–Parrinello.** En vez de converger los electrones en cada paso, a los orbitales se les da una masa ficticia y se propagan junto con los núcleos. Evita repetir la autoconsistencia a cambio de un paso de tiempo más pequeño.

**Para qué sirve.** Eventos de reacción que ocurren en picosegundos, estructura local como las capas de solvatación, espectros vibracionales y generar datos de referencia para entrenar modelos más baratos.

**Lo que no alcanza.** Los procesos más lentos que el tiempo de simulación que puedes pagar simplemente no se observan. No ver una reacción en diez picosegundos no demuestra que el sistema sea estable. Los eventos raros necesitan cálculos de barreras, muestreo mejorado o un modelo más barato entrenado con datos de AIMD.

**Parámetros que importan.** El paso de tiempo (cerca de 1 fs, o 0.5 fs con átomos ligeros), el termostato, la convergencia de los pasos electrónicos (una convergencia floja hace que la energía se desvíe) y cada parámetro de DFT del cálculo estático: funcional, corte, puntos k y corrección de dispersión.

**Límites heredados.** La AIMD es tan buena como su funcional. Las barreras y los niveles redox cargan con los errores de la DFT de base.

## Code

Los comentarios del código están en inglés.

{{example:simulation_budget.py}}

## Example

Supón que tienes un nodo durante 48 horas y tres formas de calcular fuerzas que cuestan, para la misma celda, unos 30 s, 0.05 s y 0.002 s por paso. Estos números son inventados para mostrar los órdenes de magnitud en juego. El programa reporta el tiempo simulado alcanzable:

```text
AIMD (DFT forces)                     5.8 ps in 48 h
Machine-learned potential          3456.0 ps in 48 h
Classical force field             86400.0 ps in 48 h
```

Con estas suposiciones, la AIMD llega a unos pocos picosegundos. Eso basta para ver un paso de descomposición rápido en una interfaz, y es demasiado corto para medir un coeficiente de difusión en un electrolito viscoso. La elección del método se desprende de la escala de tiempo de la pregunta.

El paso de tiempo fija cuántos pasos cuesta un picosegundo. Explora hasta dónde puede llegar para la vibración más rápida de tu sistema antes de que la energía deje de conservarse:

{{widget:md-timestep-lab}}

Pruébalo tú: ¿cuántas horas necesitarían 50 ps de AIMD a 30 s por paso con un paso de tiempo de 0.5 fs?
