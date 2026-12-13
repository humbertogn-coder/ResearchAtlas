// Password hashing for the local auth shim (seed side).
//
// The verification counterpart lives in apps/web/src/server/auth/password.ts.
// Both sides must agree on the encoded format:
//   scrypt$<N>$<r>$<p>$<salt base64url>$<hash base64url>
import { randomBytes, scryptSync } from 'node:crypto';

export const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, keyLength: 32 };

export function hashPassword(password) {
  const { N, r, p, keyLength } = SCRYPT_PARAMS;
  const salt = randomBytes(16);
  const hash = scryptSync(password.normalize('NFKC'), salt, keyLength, {
    N,
    r,
    p,
    maxmem: 128 * N * r * 2,
  });
  return ['scrypt', N, r, p, salt.toString('base64url'), hash.toString('base64url')].join('$');
}
