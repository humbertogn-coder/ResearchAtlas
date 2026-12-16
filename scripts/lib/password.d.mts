// Types for password.mjs, used by tests.
export const SCRYPT_PARAMS: { N: number; r: number; p: number; keyLength: number };
export function hashPassword(password: string): string;
