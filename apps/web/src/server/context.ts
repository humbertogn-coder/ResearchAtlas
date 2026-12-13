import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { WorkspaceRole } from '@research-atlas/domain';
import { readSession, rememberedWorkspace } from './auth/session';
import { asUser, type Db } from './db';

export interface Membership {
  workspaceId: string;
  slug: string;
  name: string;
  discipline: string | null;
  isDemo: boolean;
  role: WorkspaceRole;
  /** May record content reviews here. A hint for the UI; the database decides. */
  canReview: boolean;
  /** May create and edit concepts and links here. A hint for the UI; the database decides. */
  canCurate: boolean;
}

export interface RequestContext {
  user: { id: string; email: string; displayName: string; careerStage: string | null; isDemo: boolean };
  memberships: Membership[];
  /** The workspace the user is working in, or null when they belong to none. */
  active: Membership | null;
}

async function loadIdentity(db: Db, userId: string) {
  const profile = await db.query<{ display_name: string; career_stage: string | null; is_demo: boolean }>(
    'select display_name, career_stage, is_demo from public.profiles where id = $1',
    [userId],
  );
  // Row-level security already limits these rows to the caller's own active
  // memberships; the explicit user filter is defense in depth.
  const memberships = await db.query<{
    workspace_id: string;
    slug: string;
    name: string;
    discipline: string | null;
    is_demo: boolean;
    role: WorkspaceRole;
    can_review: boolean;
    can_curate: boolean;
  }>(
    `select m.workspace_id, w.slug, w.name, w.discipline, w.is_demo, m.role,
            (m.role <> 'guest' and (m.role = 'pi' or m.can_review)) as can_review,
            (m.role <> 'guest' and (m.role = 'pi' or m.can_curate)) as can_curate
     from public.workspace_memberships m
     join public.workspaces w on w.id = m.workspace_id
     where m.user_id = $1 and m.status = 'active'
     order by w.name`,
    [userId],
  );
  return { profile: profile.rows[0] ?? null, memberships: memberships.rows };
}

/**
 * Identity and workspace scope of the current request, derived from the
 * session cookie and verified against the database on every request.
 * The workspace cookie is only a preference: it is honored only when it names
 * a workspace the user is an active member of.
 */
export const getContext = cache(async (): Promise<RequestContext | null> => {
  const session = await readSession();
  if (!session) return null;
  const { profile, memberships } = await asUser(session.userId, (db) => loadIdentity(db, session.userId), {
    readOnly: true,
  });
  if (!profile) return null;

  const list: Membership[] = memberships.map((m) => ({
    workspaceId: m.workspace_id,
    slug: m.slug,
    name: m.name,
    discipline: m.discipline,
    isDemo: m.is_demo,
    role: m.role,
    canReview: m.can_review,
    canCurate: m.can_curate,
  }));
  const preferred = await rememberedWorkspace();
  const active = list.find((m) => m.workspaceId === preferred) ?? list[0] ?? null;

  return {
    user: {
      id: session.userId,
      email: session.email,
      displayName: profile.display_name,
      careerStage: profile.career_stage,
      isDemo: profile.is_demo,
    },
    memberships: list,
    active,
  };
});

/** For pages: send signed-out visitors to the sign-in page. */
export async function requireContext(): Promise<RequestContext> {
  const context = await getContext();
  if (!context) redirect('/login');
  return context;
}
