import { z } from 'zod';

/**
 * Authorization vocabulary shared by the database, the API and the UI.
 * The database (row-level security) is the enforcement point; these values
 * only describe it. See docs/policies/permissions.md.
 */

export const workspaceRoles = ['owner', 'admin', 'pi', 'member', 'guest'] as const;
export const workspaceRoleSchema = z.enum(workspaceRoles);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const projectRoles = ['lead', 'editor', 'reviewer', 'viewer'] as const;
export const projectRoleSchema = z.enum(projectRoles);
export type ProjectRole = z.infer<typeof projectRoleSchema>;

export const accessLevels = ['personal', 'project', 'workspace', 'guest_shared'] as const;
export const accessLevelSchema = z.enum(accessLevels);
export type AccessLevel = z.infer<typeof accessLevelSchema>;

export const reviewStatuses = ['draft', 'proposed', 'reviewed', 'superseded', 'rejected'] as const;
export const reviewStatusSchema = z.enum(reviewStatuses);
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const workspaceRoleLabels: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  pi: 'Principal investigator',
  member: 'Member',
  guest: 'Guest',
};

export const accessLevelLabels: Record<AccessLevel, string> = {
  personal: 'Only you',
  project: 'Project members',
  workspace: 'Workspace members',
  guest_shared: 'Workspace members and guests',
};

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  draft: 'Draft, not reviewed',
  proposed: 'Proposed, awaiting review',
  reviewed: 'Reviewed',
  superseded: 'Superseded',
  rejected: 'Rejected',
};

/** Guests only ever see what was explicitly shared with guests. */
export function isFullMember(role: WorkspaceRole): boolean {
  return role !== 'guest';
}

export const reviewTargets = ['entity', 'relationship', 'lesson'] as const;
export const reviewTargetSchema = z.enum(reviewTargets);
export type ReviewTarget = z.infer<typeof reviewTargetSchema>;

export const reviewDecisions = ['approved', 'reopened'] as const;
export const reviewDecisionSchema = z.enum(reviewDecisions);
export type ReviewDecision = z.infer<typeof reviewDecisionSchema>;

/**
 * The one decision a reviewer can take on a record in a given state, or null
 * when there is none. Mirrors the rules of app.review_content() in the database,
 * which remains the authority.
 */
export function availableReviewDecision(status: ReviewStatus): ReviewDecision | null {
  if (status === 'draft' || status === 'proposed') return 'approved';
  if (status === 'reviewed') return 'reopened';
  return null;
}

/** PIs review by role; other full members only when designated. Guests never. */
export function canReviewContent(role: WorkspaceRole, designated: boolean): boolean {
  if (role === 'guest') return false;
  return role === 'pi' || designated;
}

/** PIs curate by role; other full members only when designated. Guests never. */
export function canCurateContent(role: WorkspaceRole, designated: boolean): boolean {
  if (role === 'guest') return false;
  return role === 'pi' || designated;
}

/**
 * Who may designate reviewers and curators. Mirrors app.can_manage_members()
 * in the database, which remains the authority.
 */
export function canManageMembers(role: WorkspaceRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'pi';
}

/** Whether a member's review and curation rights can be changed at all. */
export function memberRightsAreFixed(role: WorkspaceRole): 'by_role' | 'guest' | null {
  if (role === 'pi') return 'by_role';
  if (role === 'guest') return 'guest';
  return null;
}
