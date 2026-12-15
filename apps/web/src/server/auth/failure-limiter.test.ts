import { describe, expect, it } from 'vitest';
import { clientAddress, FailureLimiter } from './failure-limiter';

const options = { windowMs: 1000, maxPerPair: 3, maxPerAddress: 5, maxPerEmail: 7, maxKeys: 100 };
const fail = (limiter: FailureLimiter, email: string, address: string, times: number, now = 0) => {
  for (let i = 0; i < times; i += 1) limiter.recordFailure(email, address, now);
};

describe('FailureLimiter', () => {
  it('blocks an address guessing at one account without locking the owner out elsewhere', () => {
    const limiter = new FailureLimiter(options);
    fail(limiter, 'pi@example.org', '203.0.113.9', 3);
    expect(limiter.isBlocked('pi@example.org', '203.0.113.9', 0)).toBe(true);
    expect(limiter.isBlocked('pi@example.org', '198.51.100.4', 0)).toBe(false);
    expect(limiter.isBlocked('student@example.org', '203.0.113.9', 0)).toBe(false);
  });

  it('blocks an address that spreads its guesses over many accounts', () => {
    const limiter = new FailureLimiter(options);
    for (let i = 0; i < 5; i += 1) limiter.recordFailure(`user${i}@example.org`, '203.0.113.9', 0);
    expect(limiter.isBlocked('never-tried@example.org', '203.0.113.9', 0)).toBe(true);
    expect(limiter.isBlocked('never-tried@example.org', '198.51.100.4', 0)).toBe(false);
  });

  it('bounds guesses against one account from many addresses', () => {
    const limiter = new FailureLimiter(options);
    for (let i = 0; i < 7; i += 1) limiter.recordFailure('pi@example.org', `203.0.113.${i}`, 0);
    expect(limiter.isBlocked('pi@example.org', '198.51.100.4', 0)).toBe(true);
  });

  it('forgets failures after the window', () => {
    const limiter = new FailureLimiter(options);
    fail(limiter, 'pi@example.org', '203.0.113.9', 3, 0);
    expect(limiter.isBlocked('pi@example.org', '203.0.113.9', 999)).toBe(true);
    expect(limiter.isBlocked('pi@example.org', '203.0.113.9', 1000)).toBe(false);
  });

  it('clears only the pair on success, so other counters keep their history', () => {
    const limiter = new FailureLimiter(options);
    fail(limiter, 'pi@example.org', '203.0.113.9', 2);
    limiter.recordSuccess('pi@example.org', '203.0.113.9');
    fail(limiter, 'pi@example.org', '203.0.113.9', 2);
    expect(limiter.isBlocked('pi@example.org', '203.0.113.9', 0)).toBe(false);
    fail(limiter, 'other@example.org', '203.0.113.9', 1);
    expect(limiter.isBlocked('pi@example.org', '203.0.113.9', 0)).toBe(true); // address counter reached 5
  });

  it('stays bounded in memory', () => {
    const limiter = new FailureLimiter({ ...options, maxKeys: 9 });
    for (let i = 0; i < 50; i += 1) limiter.recordFailure(`u${i}@example.org`, `203.0.113.${i}`, 0);
    expect((limiter as unknown as { failures: Map<string, number[]> }).failures.size).toBeLessThanOrEqual(11);
  });
});

describe('clientAddress', () => {
  const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name] ?? null });

  it('uses the last forwarded entry, which a client behind one proxy cannot choose', () => {
    expect(clientAddress(headers({ 'x-forwarded-for': '10.0.0.1, 203.0.113.9' }))).toBe('203.0.113.9');
    expect(clientAddress(headers({ 'x-forwarded-for': '2001:DB8::1' }))).toBe('2001:db8::1');
  });

  it('prefers the header of a trusted proxy when one is configured', () => {
    const request = headers({ 'cf-connecting-ip': '198.51.100.4', 'x-forwarded-for': '203.0.113.9' });
    expect(clientAddress(request, 'cf-connecting-ip')).toBe('198.51.100.4');
    expect(clientAddress(request)).toBe('203.0.113.9');
  });

  it('never returns arbitrary header text', () => {
    expect(clientAddress(headers({ 'x-forwarded-for': '<script>' }))).toBe('unknown');
    expect(clientAddress(headers({ 'x-forwarded-for': 'a'.repeat(200) }))).toBe('unknown');
    expect(clientAddress(headers({}))).toBe('unknown');
  });
});
