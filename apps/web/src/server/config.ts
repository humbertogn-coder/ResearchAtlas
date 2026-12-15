import 'server-only';

/**
 * Server configuration, read lazily so that `next build` never needs secrets.
 * The variables are documented in .env.example at the repository root.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.includes('__GENERATE__')) {
    throw new Error(`Missing environment variable ${name}. Run "npm run setup" at the repository root.`);
  }
  return value;
}

export function databaseConfig() {
  return {
    host: process.env.ATLAS_DB_HOST ?? '127.0.0.1',
    port: Number(process.env.ATLAS_DB_PORT ?? 54329),
    database: process.env.ATLAS_DB_NAME ?? 'researchatlas',
    // The web app only ever connects as the low-privilege login role.
    user: 'atlas_app',
    password: required('ATLAS_DB_APP_PASSWORD'),
  };
}

export function authSecret(): Uint8Array {
  const secret = required('AUTH_SECRET');
  if (secret.length < 32) throw new Error('AUTH_SECRET must be at least 32 characters long.');
  return new TextEncoder().encode(secret);
}

export function appOrigin(): string {
  return (process.env.APP_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * Name of a header in which a trusted proxy reports the client address, for
 * example `cf-connecting-ip` behind Cloudflare. Unset by default.
 */
export function trustedClientAddressHeader(): string | undefined {
  const name = process.env.ATLAS_CLIENT_ADDRESS_HEADER?.trim().toLowerCase();
  return name && /^[a-z0-9-]+$/.test(name) ? name : undefined;
}
