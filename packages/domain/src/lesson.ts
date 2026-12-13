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

const markdown = z.string().min(1).max(60_000);

/** Structured body stored in lesson_versions.body. */
export const lessonBodySchema = z.object({
  objectives: z.array(z.string().min(1).max(400)).min(1).max(12),
  assumptions: z.array(z.string().min(1).max(400)).max(12),
  concept: markdown,
  theory: markdown,
  code: markdown,
  example: markdown,
  references: z.array(lessonReferenceSchema).max(40),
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
