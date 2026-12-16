// SYNTHETIC DEMO DATA ONLY: Spanish titles and summaries of the demo concepts
// of the Northfield workspace, keyed by concept slug. English remains the source
// text; these are stored in entities.translations (see migration 0010).

export const northfieldConceptsEs = {
  'python-basics': { title: 'Python para scripts de investigación', summary: 'Leer archivos, procesar texto y automatizar análisis con programas cortos en Python.' },
  'linux-shell': { title: 'Lo esencial de la terminal de Linux', summary: 'Moverse entre carpetas, revisar archivos de texto y combinar comandos con tuberías.' },
  'hpc-batch-jobs': { title: 'Trabajos por lotes en un clúster compartido', summary: 'Por qué los cálculos largos pasan por un planificador y qué declara un script de trabajo.' },
  'quantum-mechanics-basics': { title: 'Lo esencial de la mecánica cuántica', summary: 'Funciones de onda, operadores y la ecuación de Schrödinger al nivel que pide la estructura electrónica.' },
  'crystalline-solids': { title: 'Sólidos cristalinos y periodicidad', summary: 'Redes, celdas unitarias, espacio recíproco y estados de Bloch.' },
  'density-functional-theory': { title: 'Teoría del funcional de la densidad (DFT)', summary: 'Estructura electrónica del estado base a partir de la densidad electrónica, mediante las ecuaciones de Kohn–Sham.' },
  'exchange-correlation': { title: 'Funcionales de intercambio y correlación', summary: 'La parte aproximada de la DFT: funcionales LDA, GGA e híbridos, y lo que cuesta cada uno.' },
  'basis-and-convergence': { title: 'Bases, puntos k y convergencia', summary: 'Parámetros numéricos que se ajustan hasta que la propiedad reportada deja de cambiar.' },
  'statistical-mechanics': { title: 'Lo esencial de la mecánica estadística', summary: 'Ensambles, la distribución de Boltzmann y cómo los promedios se conectan con lo que se mide.' },
  'chemical-kinetics': { title: 'Cinética química', summary: 'Leyes de velocidad, constantes de velocidad y pasos elementales.' },
  'arrhenius-rate': { title: 'La ley de Arrhenius', summary: 'Cómo una barrera y una temperatura fijan la velocidad de un proceso activado térmicamente.' },
  'transition-state-theory': { title: 'Teoría del estado de transición', summary: 'La velocidad como un flujo de equilibrio a través de una superficie divisoria en la cima de la barrera.' },
  'electron-transfer-theory': { title: 'Transferencia electrónica y teoría de Marcus', summary: 'Velocidades de transferencia electrónica a partir de la energía de reorganización, la fuerza impulsora y el acoplamiento, y transporte de carga por saltos.' },
  'kinetic-monte-carlo': { title: 'Monte Carlo cinético (kMC)', summary: 'Dinámica de estado a estado impulsada por un catálogo de eventos y sus velocidades.' },
  'molecular-dynamics': { title: 'Dinámica molecular (MD)', summary: 'Integrar las ecuaciones clásicas de movimiento de los átomos para muestrear trayectorias.' },
  'ab-initio-md': { title: 'Dinámica molecular ab initio (AIMD)', summary: 'Dinámica molecular con fuerzas calculadas a partir de la estructura electrónica en cada paso.' },
  'quantum-chemistry': { title: 'Química cuántica de moléculas', summary: 'Cálculos de moléculas basados en funciones de onda o en la densidad: orbitales, bases y energías de reacción.' },
  'solvation-models': { title: 'Solvatación implícita y explícita', summary: 'Representar el disolvente como un continuo dieléctrico, como moléculas explícitas o como ambas cosas.' },
  'nudged-elastic-band': { title: 'Banda elástica con empuje (NEB)', summary: 'Relajar una cadena de imágenes sobre el camino de mínima energía para ubicar un punto de silla y su barrera.' },
  'interatomic-force-fields': { title: 'Campos de fuerza interatómicos', summary: 'Formas funcionales fijas para interacciones de enlace y de no enlace, y cómo se obtienen sus parámetros.' },
  'reactive-force-fields': { title: 'Campos de fuerza reactivos', summary: 'Potenciales de orden de enlace que permiten formar y romper enlaces, con un costo entre los modelos de topología fija y la estructura electrónica.' },
  'ensembles-thermostats': { title: 'Ensambles, termostatos y barostatos', summary: 'Controlar la temperatura y la presión en una simulación, y lo que cada elección le hace a la dinámica.' },
  'trajectory-analysis': { title: 'Análisis de trayectorias: estructura y transporte', summary: 'Funciones de distribución radial, números de coordinación, desplazamiento cuadrático medio y coeficientes de difusión.' },
  'vibrational-spectra-simulation': { title: 'Espectros vibracionales desde simulaciones', summary: 'Densidad de estados vibracionales y espectros infrarrojo y Raman a partir de funciones de correlación de una trayectoria.' },
  'free-energy-sampling': { title: 'Energía libre y muestreo mejorado', summary: 'Estimar perfiles de energía libre de eventos raros con simulaciones sesgadas o restringidas, como el muestreo de sombrilla y la integración termodinámica.' },
  'machine-learned-potentials': { title: 'Potenciales interatómicos de aprendizaje automático (MLIP)', summary: 'Modelos flexibles entrenados con datos de estructura electrónica para correr simulaciones largas con precisión cercana a la de primeros principios.' },
  'continuum-transport': { title: 'Modelos de transporte en el continuo', summary: 'Campos de concentración y de potencial gobernados por difusión, migración y reacción a la escala de un componente de la celda.' },
  'physics-informed-neural-networks': { title: 'Redes neuronales informadas por la física (PINN)', summary: 'Redes neuronales entrenadas para cumplir una ecuación diferencial y sus condiciones de frontera junto con los datos.' },
  'multiscale-modeling': { title: 'Modelado multiescala', summary: 'Pasar barreras, velocidades y coeficientes de transporte de un nivel de descripción al siguiente, con sus incertidumbres.' },
  'electrochemistry-basics': { title: 'Lo esencial de la electroquímica', summary: 'Electrodos, electrolitos, semirreacciones y la relación entre energía libre y voltaje.' },
  'electrode-potentials': { title: 'Potenciales de electrodo y ecuación de Nernst', summary: 'Cómo depende un potencial de equilibrio de la composición y por qué todo potencial necesita una referencia.' },
  'electrode-kinetics': { title: 'Cinética de electrodo (Butler–Volmer)', summary: 'La corriente en función del sobrepotencial, la densidad de corriente de intercambio y los coeficientes de transferencia.' },
  'redox-potentials-first-principles': { title: 'Potenciales redox desde primeros principios', summary: 'Calcular potenciales de reducción y oxidación de moléculas a partir de energías libres y un modelo de solvatación.' },
  'surface-reaction-energies': { title: 'Energías de adsorción y de reacción en superficies', summary: 'Modelos de placa, energías de adsorción y diagramas de energía para procesos en superficies sólidas.' },
  catalysis: { title: 'Catálisis heterogénea y electrocatálisis', summary: 'Cómo una superficie cambia el camino de una reacción y qué descriptores se usan para comparar catalizadores.' },
  'computational-hydrogen-electrode': { title: 'Electrodo de hidrógeno computacional', summary: 'Referir los pasos de transferencia de protón y electrón al electrodo de hidrógeno para que las energías libres de DFT den potenciales límite de reacciones electrocatalíticas.' },
  'lithium-batteries': { title: 'Baterías recargables de litio', summary: 'Ánodo, cátodo, electrolito y separador, y lo que limita la energía, la potencia y la vida útil.' },
  'liquid-electrolytes': { title: 'Electrolitos líquidos', summary: 'Disolventes, sales y aditivos; solvatación de iones, pares iónicos y transporte en disolución.' },
  'lithium-metal-anode': { title: 'Ánodos de litio metálico', summary: 'Un ánodo de alta capacidad cuya reactividad y depósito desigual son los principales obstáculos para usarlo.' },
  'electrolyte-decomposition': { title: 'Descomposición del electrolito en los electrodos', summary: 'Reducción y oxidación de disolventes, sales y aditivos en la superficie de los electrodos, y los productos que dejan.' },
  'solid-electrolyte-interphase': { title: 'Interfase sólido-electrolito (SEI)', summary: 'La capa pasivante que forma la descomposición del electrolito sobre un ánodo de bajo potencial.' },
  'lithium-plating-dendrites': { title: 'Depósito de litio y crecimiento de dendritas', summary: 'Por qué el depósito de metal puede volverse desigual y qué factores de transporte y de cinética intervienen.' },
  'lithium-sulfur-chemistry': { title: 'Química litio-azufre y polisulfuros', summary: 'La reducción del azufre paso a paso a través de polisulfuros solubles, y el efecto lanzadera que causan.' },
  'span-cathodes': { title: 'Cátodos de poliacrilonitrilo sulfurado (SPAN)', summary: 'Azufre unido a una cadena de polímero, estudiado como forma de limitar la disolución de polisulfuros.' },
  'metal-organic-frameworks': { title: 'Redes metal-orgánicas (MOF)', summary: 'Sólidos cristalinos porosos de nodos metálicos y ligandos orgánicos, estudiados como anfitriones, separadores y catalizadores.' },
  vasp: { title: 'VASP', summary: 'Un código de ondas planas para cálculos periódicos de estructura electrónica y dinámica molecular ab initio.' },
  gaussian: { title: 'Gaussian', summary: 'Un paquete de química cuántica para cálculos de estructura electrónica de moléculas.' },
  lammps: { title: 'LAMMPS', summary: 'Un código de dinámica molecular para potenciales de topología fija, reactivos y de aprendizaje automático.' },
};

/** Adds the Spanish text to each entity that has one. */
export function withSpanish(entities, translations) {
  return entities.map((entity) => (translations[entity.slug] ? { ...entity, es: translations[entity.slug] } : entity));
}
