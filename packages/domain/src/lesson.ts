import { z } from 'zod';

export const lessonLevels = ['introductory', 'intermediate', 'advanced'] as const;
export const lessonLevelSchema = z.enum(lessonLevels);
export type LessonLevel = z.infer<typeof lessonLevelSchema>;

export const progressStatuses = ['not_started', 'in_progress', 'completed'] as const;
export const progressStatusSchema = z.enum(progressStatuses);
export type ProgressStatus = z.infer<typeof progressStatusSchema>;

export const progressStatusLabels: Record<ProgressStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
};

/**
 * A citation as written by the lesson's author. Whether it has been compared
 * with its source is not part of the lesson: it is recorded separately, by a
 * reviewer, as a reference check (see ReferenceCheckState).
 */
export const lessonReferenceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,80}$/),
  citation: z.string().min(1).max(1000),
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/).nullable(),
  url: z.url({ protocol: /^https$/ }).nullable(),
});
export type LessonReference = z.infer<typeof lessonReferenceSchema>;

const markdown = z.string().trim().min(1).max(60_000);
const listEntry = z.string().trim().min(1).max(400);

/**
 * Spanish text of a lesson version. References are shared with the English
 * text. `based_on_version` names the English version that was translated.
 */
export const lessonTranslationSchema = z.object({
  based_on_version: z.number().int().min(1),
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(1000),
  objectives: z.array(listEntry).max(12),
  assumptions: z.array(listEntry).max(12),
  concept: markdown,
  theory: markdown,
  code: markdown,
  example: markdown,
});
export type LessonTranslation = z.infer<typeof lessonTranslationSchema>;

/** Structured body stored in lesson_versions.body. */
export const lessonBodySchema = z
  .object({
    objectives: z.array(listEntry).min(1).max(12),
    assumptions: z.array(listEntry).max(12),
    concept: markdown,
    theory: markdown,
    code: markdown,
    example: markdown,
    references: z.array(lessonReferenceSchema).max(40),
    translations: z.object({ es: lessonTranslationSchema.optional() }).optional(),
  })
  .refine((body) => new Set(body.references.map((reference) => reference.id)).size === body.references.length, {
    path: ['references'],
    message: 'Each reference needs its own id.',
  });
export type LessonBody = z.infer<typeof lessonBodySchema>;

export const lessonSections = [
  { key: 'concept', label: 'Concept' },
  { key: 'theory', label: 'Theory' },
  { key: 'code', label: 'Code' },
  { key: 'example', label: 'Example' },
  { key: 'references', label: 'References' },
] as const;

export interface PathProgressSummary {
  total: number;
  completed: number;
  inProgress: number;
  /** Index of the first step that is not completed, or null when all are. */
  nextIndex: number | null;
}

export function summarizePathProgress(statuses: readonly ProgressStatus[]): PathProgressSummary {
  const nextIndex = statuses.findIndex((status) => status !== 'completed');
  return {
    total: statuses.length,
    completed: statuses.filter((status) => status === 'completed').length,
    inProgress: statuses.filter((status) => status === 'in_progress').length,
    nextIndex: nextIndex === -1 ? null : nextIndex,
  };
}

/** What a reviewer can record about a citation. */
export const referenceCheckOutcomes = ['confirmed', 'problem', 'withdrawn'] as const;
export const referenceCheckOutcomeSchema = z.enum(referenceCheckOutcomes);
export type ReferenceCheckOutcome = z.infer<typeof referenceCheckOutcomeSchema>;

/** Where a citation stands: nobody checked it, it matches its source, or a problem was reported. */
export type ReferenceCheckStatus = 'unchecked' | 'confirmed' | 'problem';

export interface ReferenceCheckState {
  status: ReferenceCheckStatus;
  /** Reviewer's note; always present for a reported problem. */
  note: string;
  checkedAt: string | null;
  /** Null when unchecked, or when the viewer may not see member names (guests). */
  checkedByName: string | null;
  /** The checker also authored the lesson. */
  selfCheck: boolean;
}

export const UNCHECKED_REFERENCE: ReferenceCheckState = {
  status: 'unchecked',
  note: '',
  checkedAt: null,
  checkedByName: null,
  selfCheck: false,
};

/**
 * Outcomes a reviewer can record from a given state. Mirrors
 * app.check_reference() in the database, which remains the authority.
 */
export function availableReferenceOutcomes(status: ReferenceCheckStatus): ReferenceCheckOutcome[] {
  if (status === 'unchecked') return ['confirmed', 'problem'];
  if (status === 'confirmed') return ['problem', 'withdrawn'];
  return ['confirmed', 'withdrawn'];
}

export interface ReferenceCheckSummary {
  total: number;
  confirmed: number;
  problems: number;
  unchecked: number;
}

/** Count citation states for a lesson. References without a recorded check are unchecked. */
export function summarizeReferenceChecks(
  referenceIds: readonly string[],
  checks: Readonly<Record<string, ReferenceCheckState | undefined>>,
): ReferenceCheckSummary {
  const summary: ReferenceCheckSummary = { total: referenceIds.length, confirmed: 0, problems: 0, unchecked: 0 };
  for (const id of referenceIds) {
    const status = checks[id]?.status ?? 'unchecked';
    if (status === 'confirmed') summary.confirmed += 1;
    else if (status === 'problem') summary.problems += 1;
    else summary.unchecked += 1;
  }
  return summary;
}

/** Interactive examples a lesson can embed. Each key is registered in the web app. */
export const lessonWidgetKeys = ['arrhenius-rate', 'kmc-event-selection'] as const;
export const lessonWidgetLabels: Record<(typeof lessonWidgetKeys)[number], string> = {
  'arrhenius-rate': 'Arrhenius rate calculator',
  'kmc-event-selection': 'kMC event selection, step by step',
};

const lessonFields = {
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(1000).default(''),
  level: lessonLevelSchema,
  estimatedMinutes: z.number().int().min(1).max(600),
  widgetKey: z.enum(lessonWidgetKeys).nullable().default(null),
  access: z.enum(['workspace', 'guest_shared']).default('workspace'),
  license: z.string().trim().min(1).max(300),
  body: lessonBodySchema,
};

/** A new lesson as a curator writes it. The database validates the same rules again. */
export const lessonInputSchema = z.object({ conceptId: z.uuid(), ...lessonFields });
export type LessonInput = z.infer<typeof lessonInputSchema>;

/** A new version of an existing lesson. */
export const lessonUpdateSchema = z.object({
  ...lessonFields,
  /** The version the edit was based on; a stale value is refused. */
  expectedVersion: z.number().int().min(1),
  changeNote: z.string().trim().max(500).default(''),
});
export type LessonUpdate = z.infer<typeof lessonUpdateSchema>;

/** Turn a textarea with one entry per line into a list, dropping blank lines and list markers. */
export function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
}

/** A reference id from a citation, e.g. "Kohn, W., & Sham, L. J. (1965). ..." -> "kohn-1965". */
export function suggestReferenceId(citation: string, taken: readonly string[]): string {
  const author = (citation.match(/[A-Za-z][A-Za-z'-]+/)?.[0] ?? 'reference').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const year = citation.match(/\b(1[5-9]\d{2}|20\d{2})\b/)?.[0];
  const base = (year ? `${author}-${year}` : author).slice(0, 70) || 'reference';
  let id = base.length < 2 ? `ref-${base}` : base;
  for (let n = 2; taken.includes(id); n += 1) id = `${base}-${n}`;
  return id;
}
