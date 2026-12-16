import { reviewStatusLabels, type Lang, type ProgressStatus, type ReviewStatus } from '@research-atlas/domain';

/**
 * Interface text of the shell, the Learn page and the lesson page in English
 * and Spanish. Curator and reviewer tools (authoring forms, review and
 * citation histories, settings, history) are English only in this release.
 */
const en = {
  shell: {
    skip: 'Skip to content',
    planned: 'Planned',
    search: 'Search',
    openNav: 'Open navigation',
    closeNav: 'Close navigation',
    language: 'Language',
    switchTo: 'Leer en español',
    switchToShort: 'ES',
    modules: {
      home: 'Home',
      learn: 'Learn',
      history: 'History',
      projects: 'Projects',
      library: 'Library',
      compute: 'Compute',
      team: 'Team',
      assistant: 'Assistant',
      settings: 'Settings',
    } as Record<string, string>,
  },
  progress: {
    not_started: 'Not started',
    in_progress: 'In progress',
    completed: 'Completed',
  } satisfies Record<ProgressStatus, string>,
  progressControl: {
    heading: 'Your progress',
    start: 'Start lesson',
    complete: 'Mark as completed',
    clear: 'Clear progress',
    private: 'Only you can see this.',
    rejected: 'The server rejected the change.',
  },
  learn: {
    title: 'Learn',
    intro: 'Concepts, what each one builds on, and the lessons that teach them. Your progress is visible only to you.',
    demo: 'These concepts and lessons are original drafts written for the demo. Reviews recorded here come from demo accounts, not from a subject expert.',
    levelFilter: 'Show lessons of level',
    allLevels: 'All levels',
    completedOf: (done: number, total: number) => `${done} of ${total} completed`,
    editPath: 'Edit path',
    editPathLabel: (title: string) => `Edit learning path: ${title}`,
    step: (n: number, minutes: number) => `Step ${n}, about ${minutes} min`,
    topic: (n: number) => `Topic ${n}`,
    minutes: (minutes: number) => `about ${minutes} min`,
    noStepsAtLevel: 'This path has no lessons at the selected level.',
    conceptMap: 'Concept map',
    addConcept: 'Add a concept',
    newPath: 'New learning path',
    focusMissing: 'That concept is not available in this workspace. Showing the default view instead.',
    allLessons: 'All lessons',
    noLessons: 'No lessons are shared with you in this workspace',
    teaches: (concept: string) => `Teaches ${concept}.`,
    lessonFacts: (level: string, minutes: number, animated: boolean) =>
      `${level}, about ${minutes} minutes${animated ? ', with interactive figures' : ''}.`,
    englishOnly: 'English only',
    joinWorkspace: 'Join a workspace to see its lessons',
  },
  lesson: {
    breadcrumb: 'Learn',
    facts: (level: string, minutes: number, version: number) => `${level} lesson, about ${minutes} minutes. Version ${version}.`,
    notReviewed: (demo: boolean) =>
      `No reviewer has checked this lesson yet${demo ? '. It was written as demo content' : ''}. Verify anything you intend to rely on.`,
    reviewCovers: (version: number, demo: boolean) =>
      `The review covers version ${version} of this lesson${demo ? '. In this demo workspace it was recorded by a demo account, not by a subject expert' : ''}.`,
    objectives: 'After this lesson you can',
    sections: { concept: 'Concept', theory: 'Theory', code: 'Code', example: 'Example', tryIt: 'Try it', references: 'References' },
    assumptions: 'Assumptions in this lesson',
    noReferences: 'This lesson lists no references.',
    citationSummary: (confirmed: number, total: number, problems: number) =>
      `${confirmed} of ${total} citations confirmed against their source${problems > 0 ? `, ${problems} with a reported problem` : ''}.`,
    notChecked: 'Not yet checked against the source.',
    license: (license: string, shared: string) => `Content license: ${license} Shared with: ${shared}.`,
    onThisPage: 'On this page',
    buildsOn: 'Builds on',
    noPrerequisites: (concept: string) => `No prerequisites are recorded for ${concept}.`,
    lessonPrefix: 'Lesson',
    noLessonYet: 'No lesson yet',
    otherLevels: 'Same topic, other level',
    translationMissing: '',
    translationOutdated: '',
    progressOutdated: (worked: number, current: number) =>
      `You worked on version ${worked}. The lesson has changed since; this is version ${current}.`,
  },
  widget: {
    loading: 'Loading the interactive figure…',
    unknown: (key: string) => `This lesson refers to an interactive figure (${key}) that this version of the app does not include.`,
  },
};

type UiText = typeof en;

const es: UiText = {
  shell: {
    skip: 'Saltar al contenido',
    planned: 'Planeado',
    search: 'Buscar',
    openNav: 'Abrir la navegación',
    closeNav: 'Cerrar la navegación',
    language: 'Idioma',
    switchTo: 'Read in English',
    switchToShort: 'EN',
    modules: {
      home: 'Inicio',
      learn: 'Aprender',
      history: 'Historial',
      projects: 'Proyectos',
      library: 'Biblioteca',
      compute: 'Cómputo',
      team: 'Equipo',
      assistant: 'Asistente',
      settings: 'Configuración',
    },
  },
  progress: {
    not_started: 'Sin empezar',
    in_progress: 'En curso',
    completed: 'Completada',
  },
  progressControl: {
    heading: 'Tu avance',
    start: 'Empezar la lección',
    complete: 'Marcar como completada',
    clear: 'Borrar el avance',
    private: 'Solo tú puedes verlo.',
    rejected: 'El servidor rechazó el cambio.',
  },
  learn: {
    title: 'Aprender',
    intro: 'Conceptos, lo que cada uno necesita antes y las lecciones que los enseñan. Tu avance solo lo ves tú.',
    demo: 'Estos conceptos y lecciones son borradores originales escritos para la demostración. Las revisiones registradas aquí vienen de cuentas de demostración, no de un experto en el tema.',
    levelFilter: 'Mostrar lecciones de nivel',
    allLevels: 'Todos los niveles',
    completedOf: (done, total) => `${done} de ${total} completadas`,
    editPath: 'Editar la ruta',
    editPathLabel: (title) => `Editar la ruta de aprendizaje: ${title}`,
    step: (n, minutes) => `Paso ${n}, unos ${minutes} min`,
    topic: (n) => `Tema ${n}`,
    minutes: (minutes) => `unos ${minutes} min`,
    noStepsAtLevel: 'Esta ruta no tiene lecciones del nivel elegido.',
    conceptMap: 'Mapa de conceptos',
    addConcept: 'Agregar un concepto',
    newPath: 'Nueva ruta de aprendizaje',
    focusMissing: 'Ese concepto no está disponible en este espacio de trabajo. Se muestra la vista inicial.',
    allLessons: 'Todas las lecciones',
    noLessons: 'No hay lecciones compartidas contigo en este espacio de trabajo',
    teaches: (concept) => `Enseña: ${concept}.`,
    lessonFacts: (level, minutes, animated) =>
      `${level}, unos ${minutes} minutos${animated ? ', con figuras interactivas' : ''}.`,
    englishOnly: 'Solo en inglés',
    joinWorkspace: 'Únete a un espacio de trabajo para ver sus lecciones',
  },
  lesson: {
    breadcrumb: 'Aprender',
    facts: (level, minutes, version) => `Lección de nivel ${level.toLowerCase()}, unos ${minutes} minutos. Versión ${version}.`,
    notReviewed: (demo) =>
      `Ningún revisor ha comprobado esta lección${demo ? '. Se escribió como contenido de demostración' : ''}. Verifica lo que pienses usar.`,
    reviewCovers: (version, demo) =>
      `La revisión cubre la versión ${version} de esta lección${demo ? '. En este espacio de demostración la registró una cuenta de demostración, no un experto en el tema' : ''}.`,
    objectives: 'Al terminar esta lección podrás',
    sections: { concept: 'Concepto', theory: 'Teoría', code: 'Código', example: 'Ejemplo', tryIt: 'Pruébalo', references: 'Referencias' },
    assumptions: 'Supuestos de esta lección',
    noReferences: 'Esta lección no tiene referencias.',
    citationSummary: (confirmed, total, problems) =>
      `${confirmed} de ${total} citas comprobadas contra su fuente${problems > 0 ? `, ${problems} con un problema reportado` : ''}.`,
    notChecked: 'Todavía no se ha comprobado contra la fuente.',
    license: (license, shared) => `Licencia del contenido: ${license} Compartida con: ${shared}.`,
    onThisPage: 'En esta página',
    buildsOn: 'Se apoya en',
    noPrerequisites: (concept) => `No hay requisitos registrados para ${concept}.`,
    lessonPrefix: 'Lección',
    noLessonYet: 'Aún sin lección',
    otherLevels: 'El mismo tema, otro nivel',
    translationMissing:
      'Esta lección todavía no tiene traducción al español; se muestra el texto original en inglés.',
    translationOutdated: '',
    progressOutdated: (worked, current) =>
      `Trabajaste en la versión ${worked}. La lección cambió desde entonces; esta es la versión ${current}.`,
  },
  widget: {
    loading: 'Cargando la figura interactiva…',
    unknown: (key) => `Esta lección usa una figura interactiva (${key}) que esta versión de la aplicación no incluye.`,
  },
};

export const uiText: Record<Lang, UiText> = { en, es };

/** Note shown above a Spanish lesson whose English text changed after it was translated. */
export function outdatedTranslationNote(basedOn: number, current: number): string {
  return `Esta traducción corresponde a la versión ${basedOn}; el texto en inglés ya va en la versión ${current} y puede tener cambios que aún no están aquí.`;
}

const REVIEW_STATUS_ES: Record<ReviewStatus, string> = {
  draft: 'Borrador, sin revisar',
  proposed: 'Propuesto, en espera de revisión',
  reviewed: 'Revisado',
  superseded: 'Reemplazado',
  rejected: 'Rechazado',
};

/** Review state of a record in the reader's language. */
export function reviewStatusLabel(status: ReviewStatus, lang: Lang): string {
  return lang === 'es' ? REVIEW_STATUS_ES[status] : reviewStatusLabels[status];
}
