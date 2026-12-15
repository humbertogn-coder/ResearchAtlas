import 'server-only';
import type { MemberRights, WorkspaceRole } from '@research-atlas/domain';
import type { Db } from '../db';

export interface Member {
  userId: string;
  displayName: string;
  careerStage: string | null;
  isDemo: boolean;
  role: WorkspaceRole;
  /** The stored designations. The PI reviews and curates by role whatever these say. */
  canReview: boolean;
  canCurate: boolean;
}

/**
 * Active members of a workspace. Row-level security shows the list to full
 * members only; a guest gets their own row.
 */
export async function listMembers(db: Db, workspaceId: string): Promise<Member[]> {
  const { rows } = await db.query<{
    user_id: string;
    display_name: string;
    career_stage: string | null;
    is_demo: boolean;
    role: WorkspaceRole;
    can_review: boolean;
    can_curate: boolean;
  }>(
    `select m.user_id, p.display_name, p.career_stage, p.is_demo, m.role, m.can_review, m.can_curate
     from public.workspace_memberships m
     join public.profiles p on p.id = m.user_id
     where m.workspace_id = $1 and m.status = 'active'
     order by array_position(array['pi', 'owner', 'admin', 'member', 'guest'], m.role::text), p.display_name`,
    [workspaceId],
  );
  return rows.map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    careerStage: row.career_stage,
    isDemo: row.is_demo,
    role: row.role,
    canReview: row.can_review,
    canCurate: row.can_curate,
  }));
}

export type MemberRightsResult =
  | { ok: true; changed: boolean }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'bad_request'; message: string };

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`;

/** Designate or undesignate a reviewer or curator through app.set_member_rights, which is the authority. */
export async function setMemberRights(db: Db, workspaceId: string, userId: string, rights: MemberRights): Promise<MemberRightsResult> {
  await db.query('savepoint member_rights');
  try {
    const { rows } = await db.query<{ changed: boolean }>('select app.set_member_rights($1, $2, $3, $4) as changed', [
      workspaceId,
      userId,
      rights.canReview,
      rights.canCurate,
    ]);
    return { ok: true, changed: rows[0]!.changed };
  } catch (error) {
    await db.query('rollback to savepoint member_rights');
    const { code, message } = error as { code?: string; message: string };
    switch (code) {
      case 'P0002':
        return { ok: false, reason: 'not_found', message: 'Not found.' };
      case '42501':
        return { ok: false, reason: 'forbidden', message: sentence(message) };
      case '22023':
        return { ok: false, reason: 'bad_request', message: sentence(message) };
      default:
        throw error;
    }
  }
}
