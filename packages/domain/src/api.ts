import { z } from 'zod';
import { reviewDecisionSchema, reviewTargetSchema } from './access';
import { accessLevelSchema } from './access';
import { entityTypeSchema, GRAPH_MAX_DEPTH, learnEntityTypes, learnRelationTypes } from './graph';
import { progressStatusSchema, referenceCheckOutcomeSchema } from './lesson';

/** Request contracts of /api/v1. Responses are documented in docs/api.md. */

export const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const selectWorkspaceInputSchema = z.object({ workspaceId: z.uuid() });

export const progressInputSchema = z.object({ status: progressStatusSchema });
export type ProgressInput = z.infer<typeof progressInputSchema>;

/** Comma-separated list of entity types, e.g. "concept,method". */
const entityTypeList = z
  .string()
  .max(400)
  .transform((value) => value.split(',').map((part) => part.trim()).filter(Boolean))
  .pipe(z.array(entityTypeSchema).max(20));

export const neighborhoodQuerySchema = z.object({
  /** Entity id to center on. Omit to get the whole (bounded) learning graph. */
  focus: z.uuid().optional(),
  depth: z.coerce.number().int().min(1).max(GRAPH_MAX_DEPTH).default(1),
  types: entityTypeList.optional(),
});
export type NeighborhoodQuery = z.infer<typeof neighborhoodQuerySchema>;

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(120),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const reviewInputSchema = z.object({
  targetType: reviewTargetSchema,
  targetId: z.uuid(),
  decision: reviewDecisionSchema,
  note: z.string().trim().max(2000).default(''),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const reviewHistoryQuerySchema = z.object({ targetType: reviewTargetSchema, targetId: z.uuid() });

export const referenceCheckInputSchema = z
  .object({
    referenceId: z.string().regex(/^[a-z0-9-]{2,80}$/),
    outcome: referenceCheckOutcomeSchema,
    note: z.string().trim().max(2000).default(''),
  })
  .refine((input) => input.outcome !== 'problem' || input.note.length > 0, {
    path: ['note'],
    message: 'Describe the problem with the citation.',
  });
export type ReferenceCheckInput = z.infer<typeof referenceCheckInputSchema>;

const sharedAccessSchema = accessLevelSchema.extract(['workspace', 'guest_shared']);

/** A concept as a curator writes it. The database validates the same rules again. */
export const conceptInputSchema = z.object({
  type: z.enum(learnEntityTypes),
  title: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(1000).default(''),
  tags: z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/)).max(8).default([]),
  access: sharedAccessSchema.default('workspace'),
});
export type ConceptInput = z.infer<typeof conceptInputSchema>;

export const conceptUpdateSchema = conceptInputSchema.extend({
  /** The version the edit was based on; a stale value is refused. */
  expectedVersion: z.number().int().min(1),
  changeNote: z.string().trim().max(500).default(''),
});
export type ConceptUpdate = z.infer<typeof conceptUpdateSchema>;

export const linkInputSchema = z
  .object({
    sourceId: z.uuid(),
    targetId: z.uuid(),
    type: z.enum(learnRelationTypes),
    rationale: z.string().trim().min(1).max(500),
    access: sharedAccessSchema.default('workspace'),
  })
  .refine((input) => input.sourceId !== input.targetId, { path: ['targetId'], message: 'A concept cannot be linked to itself.' });
export type LinkInput = z.infer<typeof linkInputSchema>;

export const learningPathInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(1000).default(''),
  access: sharedAccessSchema.default('workspace'),
  steps: z
    .array(z.object({ lessonId: z.uuid(), note: z.string().trim().max(300).default('') }))
    .min(1, 'A learning path needs at least one step.')
    .max(30)
    .refine((steps) => new Set(steps.map((step) => step.lessonId)).size === steps.length, {
      message: 'A lesson can appear only once in a path.',
    }),
});
export type LearningPathInput = z.infer<typeof learningPathInputSchema>;

export const learningPathUpdateSchema = learningPathInputSchema.extend({ expectedVersion: z.number().int().min(1) });
export type LearningPathUpdate = z.infer<typeof learningPathUpdateSchema>;

export const memberRightsSchema = z.object({
  canReview: z.boolean(),
  canCurate: z.boolean(),
});
export type MemberRights = z.infer<typeof memberRightsSchema>;

export const apiErrorCodes = [
  'bad_request',
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
  'rate_limited',
  'internal_error',
] as const;
export type ApiErrorCode = (typeof apiErrorCodes)[number];

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; details?: unknown };
}
