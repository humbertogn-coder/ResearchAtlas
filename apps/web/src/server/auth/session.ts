import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { appOrigin, authSecret } from '../config';

export const SESSION_COOKIE = 'ra_session';
export const WORKSPACE_COOKIE = 'ra_workspace';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const ISSUER = 'researchatlas';
const AUDIENCE = 'researchatlas-web';

export interface Session {
  userId: string;
  email: string;
}

/**
 * Cookies are marked Secure when the deployment is configured with an https
 * origin, or when the request reached the app through a proxy that terminated
 * https (a tunnel or a reverse proxy sets X-Forwarded-Proto). A forged header
 * can only make a cookie stricter, never weaker.
 */
async function cookieOptions(maxAge: number) {
  const forwardedProto = (await headers()).get('x-forwarded-proto')?.split(',')[0]?.trim();
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: appOrigin().startsWith('https://') || forwardedProto === 'https',
    path: '/',
    maxAge,
  };
}

export async function createSession(session: Session): Promise<void> {
  const token = await new SignJWT({ email: session.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(session.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(authSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, await cookieOptions(SESSION_TTL_SECONDS));
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const expired = await cookieOptions(0);
  store.set(SESSION_COOKIE, '', expired);
  store.set(WORKSPACE_COOKIE, '', expired);
}

export async function readSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, authSecret(), {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

/** Remember which workspace the user is working in. Membership is re-checked on every request. */
export async function rememberWorkspace(workspaceId: string): Promise<void> {
  const store = await cookies();
  store.set(WORKSPACE_COOKIE, workspaceId, await cookieOptions(60 * 60 * 24 * 30));
}

export async function rememberedWorkspace(): Promise<string | null> {
  const store = await cookies();
  return store.get(WORKSPACE_COOKIE)?.value ?? null;
}
