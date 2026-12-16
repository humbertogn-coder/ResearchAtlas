---
title: "Cómo preparar una simulación AIMD de una interfaz electrodo-electrolito"
summary: "Una receta paso a paso para construir, correr y analizar una simulación de dinámica molecular ab initio de un ánodo metálico en contacto con un electrolito, con las comprobaciones que hacen el resultado reproducible."
objectives:
  - Elegir una placa, una región de electrolito y un vacío para una celda de interfaz, y contar sus átomos.
  - Escribir una entrada inicial para una corrida NVT de Born–Oppenheimer y justificar cada parámetro.
  - Decidir cuándo una corrida está equilibrada, con promedios por bloques.
  - Planear el análisis que convierte una trayectoria en conteos de electrones, productos de reacción y estructuras.
  - Enumerar lo que una simulación así no puede decir.
assumptions:
  - Los parámetros son puntos de partida comunes en la literatura, no recomendaciones para un sistema específico; cada uno debe probarse.
  - El potencial del electrodo no se controla; el metal simplemente aporta electrones.
  - Los números del ejemplo son ilustrativos; la traza de temperatura es sintética.
---

## Concept

Una simulación AIMD de un ánodo metálico en contacto con un electrolito responde preguntas que ningún experimento puede ver directamente: qué molécula toma el primer electrón, qué tan rápido se deshace un anión de la sal, cuáles son los primeros productos sólidos y cómo se coordinan los iones de litio en la superficie. Solo cubre decenas de picosegundos y unos cientos de átomos, así que la preparación decide si el resultado significa algo. Esta lección recorre esa preparación en el orden en que la harías.

Arma una celda y mira qué tan rápido crecen el número de átomos y el costo:

{{widget:interface-cell-lab}}

## Theory

**1. La placa del electrodo.**
- Elige una cara de índices bajos del metal, por ejemplo (100) o (110) para el litio cúbico centrado en el cuerpo.
- Usa suficientes capas para que el centro se comporte como el volumen: de cuatro a seis es común. Fija una o dos capas inferiores en posiciones de volumen.
- Haz la celda lateral lo bastante grande para que varias moléculas toquen la superficie sin tocar sus propias imágenes periódicas: 1–1.5 nm es típico.

**2. La región del electrolito.**
- Llénala a la densidad experimental, con la proporción experimental de sal a disolvente, redondeada a moléculas enteras. Con celdas pequeñas el redondeo importa: una unidad de sal más o menos puede cambiar la concentración en 50 %.
- Acomoda las moléculas con una herramienta como Packmol, dejando al menos 2 Å entre átomos, y luego relaja o preequilibra el líquido con MD clásica manteniendo fija la placa.

**3. Vacío o sándwich.** Deja 10–15 Å de vacío sobre el líquido y agrega una corrección de dipolo, o deja que el electrolito llene todo el espacio entre la placa y su imagen periódica. El vacío agrega una superficie líquido-vacío; el sándwich la quita pero agrega un segundo contacto con el metal.

**4. Estructura electrónica.** Son elecciones comunes un funcional GGA como PBE con una corrección de dispersión (por ejemplo DFT-D3), potenciales PAW, un corte de ondas planas de unos 400 eV y muestreo en el punto Γ para celdas de este tamaño. Activa la polarización de espín si pueden formarse radicales, lo que es probable cuando se reducen moléculas. Comprueba el corte y los puntos k en algunas configuraciones antes de la corrida larga.

**5. Dinámica.**
- Corre NVT con un termostato de Nosé–Hoover cerca de la temperatura ambiente. A veces se usa una temperatura algo mayor (330–400 K) para acelerar los eventos; dilo cuando lo reportes.
- Usa un paso de tiempo de cerca de 1 fs, o 0.5 fs si hay hidrógeno, salvo que al hidrógeno se le dé la masa del deuterio.
- Planea 10–30 ps. Descarta la parte de equilibrado, decidida con promedios por bloques de la temperatura y la energía, no a ojo.

**6. Análisis.**
- **Conteo de electrones:** cargas de Bader sumadas sobre cada molécula, cuadro por cuadro. Una molécula cuya carga cambia en −1 o −2 se ha reducido, y el momento del cambio dice cuándo.
- **Ruptura de enlaces:** las distancias de los enlaces que esperas que se rompan, con un umbral.
- **Productos y estructura:** fragmentos, funciones de distribución radial Li–O y Li–F, números de coordinación.
- **Estadística:** una trayectoria es una sola historia de eventos. Repite desde configuraciones iniciales distintas antes de sacar conclusiones.

**7. Lo que no puede decir.** La simulación ve picosegundos, no las horas en que crece una interfase. El potencial del electrodo no se controla, así que el metal actúa como una fuente ilimitada de electrones. La celda es mucho más pequeña que cualquier interfaz real. Usa estos resultados para mecanismos y primeros productos; usa Monte Carlo cinético, modelos de mesoescala o de continuo para el crecimiento.

## Code

El programa planea una celda, compara su costo con una referencia de 200 átomos, escribe una entrada inicial de VASP para dinámica NVT y encuentra el punto de equilibrado de una traza de temperatura sintética. Los comentarios del código están en inglés.

{{example:aimd_interface_setup.py}}

## Example

```text
electrolyte: 17 solvent, 2 salt, 292 atoms
slab: 80 atoms; total 372 atoms; cost per step x6.4 of a 200-atom cell
SYSTEM = metal | electrolyte AIMD (starting point)
PREC = Normal; ENCUT = 400; EDIFF = 1E-5; ALGO = Fast; LREAL = Auto
ISMEAR = 0; SIGMA = 0.05
IVDW = 11            ! DFT-D3 dispersion
ISPIN = 1            ! 2 if radicals or open shells can form
ISYM = 0
IBRION = 0; POTIM = 1.0; NSW = 15000
MDALGO = 2; SMASS = 0; TEBEG = 330; TEEND = 330   ! Nose-Hoover NVT
LWAVE = .FALSE.; LCHARG = .FALSE.
equilibrated after step 1250; mean of the rest 330.4 K
```

Una placa de litio (100) de 4 × 4 con cinco capas y 16 Å de un electrolito de éter 1 M ya tiene 372 átomos y cuesta seis veces más por paso que una celda de 200 átomos. A 1 fs por paso, 15 000 pasos dan 15 ps, de los cuales los primeros 1.25 ps son de equilibrado en este caso.

El INCAR es un punto de partida. Las etiquetas y los valores por defecto cambian entre versiones del código, así que revisa cada una en el manual de la versión que uses, y guarda los archivos de entrada junto con los resultados para que cualquiera pueda repetir la corrida.

Pruébalo tú: duplica el grosor del electrolito a 32 Å. ¿Cuántos átomos tiene la celda y cuánto más cuesta cada paso?
