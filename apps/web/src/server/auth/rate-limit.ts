import 'server-only';

/**
 * Minimal in-memory limiter for failed sign-in attempts.
 *
 * Limitation: state is per process, so it does not coordinate several app
 * instances and is cleared on restart. Adequate for local use and a single
 * pilot instance; a shared store is required before scaling out
 * (see docs/threat-model.md).
 */

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const MAX_KEYS = 10_000;

const failures = new Map<string, number[]>();

function recent(key: string, now: number): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length === 0) failures.delete(key);
  else failures.set(key, list);
  return list;
}

export function isBlocked(key: string, now = Date.now()): boolean {
  return recent(key, now).length >= MAX_FAILURES;
}

export function recordFailure(key: string, now = Date.now()): void {
  if (failures.size >= MAX_KEYS && !failures.has(key)) {
    const oldest = failures.keys().next().value;
    if (oldest !== undefined) failures.delete(oldest);
  }
  failures.set(key, [...recent(key, now), now]);
}

export function clearFailures(key: string): void {
  failures.delete(key);
}
