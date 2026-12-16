// Types for local-accounts.mjs, used by tests/db/local-accounts.test.ts.
import type pg from 'pg';

export const DEMO_EMAIL_DOMAIN: string;
export const WORKSPACE_ROLES: readonly ['owner', 'admin', 'pi', 'member', 'guest'];
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];
export const ROLE_DESCRIPTIONS: Record<WorkspaceRole, string>;
export const PASSWORD_MIN_LENGTH: number;
export const PASSWORD_MAX_LENGTH: number;

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };
export function normalizeEmail(raw: unknown): Checked<string>;
export function checkDisplayName(raw: unknown): Checked<string>;
export function checkNewPassword(password: string, confirmation: string): string | null;

export function usesLocalAuthShim(client: pg.ClientBase): Promise<boolean>;
export function countLocalAccounts(client: pg.ClientBase): Promise<number>;
export function listWorkspaces(client: pg.ClientBase): Promise<{ id: string; slug: string; name: string; is_demo: boolean }[]>;
export function findAccount(
  client: pg.ClientBase,
  email: string,
): Promise<{ id: string; email: string; created_at: Date; disabled_at: Date | null; display_name: string | null; career_stage: string | null } | null>;

export interface LocalAccountMembership {
  workspace: string;
  role: WorkspaceRole;
  status: 'active' | 'suspended';
  canReview: boolean;
  canCurate: boolean;
}
export function listLocalAccounts(
  client: pg.ClientBase,
): Promise<{ email: string; display_name: string | null; created_at: Date; disabled_at: Date | null; memberships: LocalAccountMembership[] }[]>;

export function upsertLocalAccount(
  client: pg.ClientBase,
  account: {
    email: string;
    displayName: string;
    careerStage?: string | null;
    workspaceSlug: string;
    role: string;
    passwordHash?: string | null;
  },
): Promise<{ userId: string; created: boolean; passwordChanged: boolean; membership: 'added' | 'updated' | 'unchanged' }>;

export interface CapturedMembership {
  workspace: string;
  user_id: string;
  role: WorkspaceRole;
  status: 'active' | 'suspended';
  can_review: boolean;
  can_curate: boolean;
}
export function captureLocalMemberships(client: pg.ClientBase): Promise<CapturedMembership[]>;
export function restoreLocalMemberships(client: pg.ClientBase, captured: CapturedMembership[]): Promise<CapturedMembership[]>;
