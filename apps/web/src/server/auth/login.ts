import 'server-only';
import { asAuthService } from '../db';
import { burnVerification, verifyPassword } from './password';
import { signInLimiter } from './rate-limit';

export type LoginResult =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: 'invalid_credentials' | 'rate_limited' };

/**
 * Check an email and password against the local credential store.
 * The outcome for an unknown email, a wrong password and a disabled account is
 * deliberately indistinguishable to the caller.
 */
export async function verifyLogin(email: string, password: string, address: string): Promise<LoginResult> {
  if (signInLimiter.isBlocked(email, address)) return { ok: false, reason: 'rate_limited' };

  const user = await asAuthService(async (db) => {
    const { rows } = await db.query<{ id: string; encrypted_password: string; disabled_at: Date | null }>(
      'select id, encrypted_password, disabled_at from auth.users where email = $1',
      [email],
    );
    return rows[0] ?? null;
  });

  let valid = false;
  if (user) valid = await verifyPassword(password, user.encrypted_password);
  else await burnVerification(password);

  const success = Boolean(user && valid && !user.disabled_at);
  // Sign-in audit trail. Failed attempts are recorded without the email address.
  await asAuthService((db) =>
    db.query('insert into public.audit_events (actor_id, action) values ($1, $2)', [
      success ? user!.id : null,
      success ? 'auth.login_succeeded' : 'auth.login_failed',
    ]),
  );

  if (!success) {
    signInLimiter.recordFailure(email, address);
    return { ok: false, reason: 'invalid_credentials' };
  }
  signInLimiter.recordSuccess(email, address);
  return { ok: true, userId: user!.id, email };
}
