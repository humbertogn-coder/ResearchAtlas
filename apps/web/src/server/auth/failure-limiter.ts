/**
 * Counts failed sign-in attempts in a sliding window and decides when to stop
 * accepting more. Pure logic, no I/O, so it can be unit tested.
 *
 * Three counters work together:
 *
 * - **pair** (email + client address): the ordinary lockout. Someone guessing
 *   passwords for an account is stopped without locking the account's owner
 *   out from another address.
 * - **address**: one client trying many accounts.
 * - **email**: an upper bound on guesses against one account from many
 *   addresses. It is the only counter that can lock out the real owner, so
 *   its limit is the highest.
 */

export interface LimiterOptions {
  windowMs: number;
  maxPerPair: number;
  maxPerAddress: number;
  maxPerEmail: number;
  maxKeys: number;
}

export const defaultLimiterOptions: LimiterOptions = {
  windowMs: 15 * 60 * 1000,
  maxPerPair: 8,
  maxPerAddress: 30,
  maxPerEmail: 40,
  maxKeys: 10_000,
};

export class FailureLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(private readonly options: LimiterOptions = defaultLimiterOptions) {}

  private recent(key: string, now: number): number[] {
    const list = (this.failures.get(key) ?? []).filter((t) => now - t < this.options.windowMs);
    if (list.length === 0) this.failures.delete(key);
    else this.failures.set(key, list);
    return list;
  }

  private add(key: string, now: number): void {
    if (this.failures.size >= this.options.maxKeys && !this.failures.has(key)) {
      const oldest = this.failures.keys().next().value;
      if (oldest !== undefined) this.failures.delete(oldest);
    }
    this.failures.set(key, [...this.recent(key, now), now]);
  }

  isBlocked(email: string, address: string, now = Date.now()): boolean {
    return (
      this.recent(`p:${address}|${email}`, now).length >= this.options.maxPerPair ||
      this.recent(`a:${address}`, now).length >= this.options.maxPerAddress ||
      this.recent(`e:${email}`, now).length >= this.options.maxPerEmail
    );
  }

  recordFailure(email: string, address: string, now = Date.now()): void {
    this.add(`p:${address}|${email}`, now);
    this.add(`a:${address}`, now);
    this.add(`e:${email}`, now);
  }

  /** A successful sign-in clears the pair only: it proves nothing about other addresses. */
  recordSuccess(email: string, address: string): void {
    this.failures.delete(`p:${address}|${email}`);
  }
}

/**
 * The address a request came from, as well as the app can know it.
 *
 * `trustedHeader` names a header set by a proxy the deployment trusts (for
 * example `cf-connecting-ip` behind Cloudflare). Without it the last entry of
 * X-Forwarded-For is used: a proxy appends the address it saw, so the last
 * entry is the one a client cannot choose when exactly one proxy is in front.
 * With no proxy at all the value is whatever the client sent, which is why the
 * per-email counter exists.
 */
export function clientAddress(headers: { get(name: string): string | null }, trustedHeader?: string): string {
  const clean = (value: string | null | undefined) => {
    const text = value?.trim().toLowerCase();
    return text && text.length <= 64 && /^[0-9a-f:.]+$/.test(text) ? text : null;
  };
  if (trustedHeader) {
    const trusted = clean(headers.get(trustedHeader));
    if (trusted) return trusted;
  }
  const forwarded = headers.get('x-forwarded-for')?.split(',').pop();
  return clean(forwarded) ?? 'unknown';
}
