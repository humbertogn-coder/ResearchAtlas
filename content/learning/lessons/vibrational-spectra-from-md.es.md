---
title: "Espectros vibracionales a partir de dinámica molecular"
summary: "Cómo la función de autocorrelación de velocidades de una trayectoria da una densidad de estados vibracionales, qué fija su resolución y cómo compararla con un espectro infrarrojo o Raman."
objectives:
  - Calcular una función de autocorrelación de velocidades normalizada.
  - Convertirla en un espectro con una transformada de Fourier con ventana y leer las posiciones de los picos.
  - Elegir un paso de tiempo y una duración de trayectoria para un intervalo de frecuencias y una resolución deseados.
  - Explicar en qué se distinguen los espectros infrarrojo y Raman de la densidad de estados vibracionales.
assumptions:
  - Núcleos clásicos; las intensidades no se corrigen por efectos cuánticos.
  - La trayectoria está equilibrada y es larga comparada con la longitud de correlación usada.
  - La serie de velocidades del ejemplo es sintética, construida con dos frecuencias conocidas.
---

## Concept

Toda trayectoria contiene su propio espectro vibracional. Los átomos oscilan a las frecuencias de los enlaces y modos en que participan, y esas oscilaciones se repiten en las velocidades. Correlacionar las velocidades consigo mismas en el tiempo y luego tomar la transformada de Fourier da las frecuencias presentes: la densidad de estados vibracionales.

Esto conecta una simulación directamente con el experimento. La espectroscopía infrarroja y la Raman están entre las principales formas de identificar especies en interfaces, como los productos de descomposición en una interfase. Un espectro calculado ayuda a asignar los picos.

## Theory

**Autocorrelación de velocidades.** C(τ) = ⟨v(t)·v(t+τ)⟩ / ⟨v²⟩ se promedia sobre los orígenes de tiempo t, sobre los átomos y sobre las componentes cartesianas. Empieza en 1 y decae conforme los movimientos pierden memoria. Sus oscilaciones son las vibraciones.

**Espectro.** La transformada de Fourier de C(τ) da la densidad de estados vibracionales. Multiplicar C(τ) por una ventana que va suavemente a cero, como una ventana de Hann, suprime las ondulaciones que produce cortar la función.

**Paso de tiempo e intervalo.** El número de onda más alto que puede representar un paso de tiempo es 1/(2c·Δt). Son unos 16 700 cm⁻¹ para 1 fs. Pero para describir bien el movimiento, el paso debe ser mucho más corto que el periodo más rápido. Un estiramiento O–H cerca de 3600 cm⁻¹ tiene un periodo de unos 9 fs; por eso los átomos ligeros necesitan pasos de 0.5–1 fs.

**Resolución.** Los picos más cercanos que unos 1/(c·τ_max) no pueden separarse, donde τ_max es el tiempo de correlación más largo que se usa. Eso son 33 cm⁻¹ para 1 ps. Una correlación más larga necesita trayectorias más largas, así que la resolución cuesta tiempo de simulación. Este es el límite principal de la AIMD.

**Infrarrojo y Raman.** La densidad de estados vibracionales muestra cada modo con un peso que fija su movimiento ponderado por la masa.
- Un espectro infrarrojo necesita la autocorrelación del momento dipolar.
- Un espectro Raman necesita la polarizabilidad.

Esto requiere dipolos de centros de Wannier o de análisis de carga, o polarizabilidades de cálculos de respuesta. Hay picos que pueden aparecer en la densidad de estados y faltar en un espectro medido.

**Comparar con el experimento.** Las frecuencias calculadas cargan con los errores del funcional y del campo de fuerza, a menudo de unos pocos por ciento. Compara patrones y corrimientos entre sistemas relacionados más que posiciones absolutas. Asigna un pico revisando qué átomos se mueven a esa frecuencia.

## Code

Los comentarios del código están en inglés.

{{example:vibrational_spectrum.py}}

## Example

El programa construye una serie sintética de velocidades con vibraciones en 800 y 1750 cm⁻¹, y luego las recupera:

```text
time step 1.0 fs -> highest representable wavenumber 16678 cm-1
correlation length 600 fs -> resolution about 56 cm-1
peaks found at: 800 cm-1, 1752 cm-1
```

Las dos frecuencias se recuperan dentro del espaciado de 4 cm⁻¹ de la malla de salida, mucho más fino que la resolución de 56 cm⁻¹. Aquí funciona porque los dos picos están muy separados. Dos modos a 30 cm⁻¹ de distancia se fundirían en un solo pico con esta longitud de correlación.

Explora el mismo compromiso de forma interactiva. Acerca las dos vibraciones y luego alarga la correlación hasta que vuelvan a separarse:

{{widget:vibration-spectrum-lab}}

Pruébalo tú: agrega un tercer modo en 1780 cm⁻¹. ¿Qué longitud de correlación necesitas para que se separe del de 1750 cm⁻¹?
