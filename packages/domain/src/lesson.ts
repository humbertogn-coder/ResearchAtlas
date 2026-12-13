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
 * A reference is 'unverified' until a person has checked the citation against
 * the source. Seeded demo references all start as unverified.
 */
export const lessonReferenceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,80}$/),
  citation: z.string().min(1).max(1000),
  doi: z.string().regex(/^10\.\d{4,9}\/\S+$/).nullable(),
  url: z.url({ protocol: /^https$/ }).nullable(),
  verification: z.enum(['unverified', 'verified']),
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
