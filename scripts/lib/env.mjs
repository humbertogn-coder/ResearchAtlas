// Shared environment loading for the Node scripts (not used by the web app,
// which reads the same variables through apps/web/src/server/config.ts).
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadEnv() {
  const envFile = join(repoRoot, '.env');
  if (existsSync(envFile)) dotenv.config({ path: envFile, quiet: true });
}

export function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.includes('__GENERATE__')) {
    throw new Error(`Missing environment variable ${name}. Run "npm run setup" to create .env.`);
  }
  return value;
}

export function dbSettings() {
  return {
    host: process.env.ATLAS_DB_HOST ?? '127.0.0.1',
    port: Number(process.env.ATLAS_DB_PORT ?? 54329),
    database: process.env.ATLAS_DB_NAME ?? 'researchatlas',
  };
}

export function adminConnection() {
  return {
    ...dbSettings(),
    user: process.env.ATLAS_DB_ADMIN_USER ?? 'postgres',
    password: requireEnv('ATLAS_DB_ADMIN_PASSWORD'),
  };
}

export function appConnection() {
  return { ...dbSettings(), user: 'atlas_app', password: requireEnv('ATLAS_DB_APP_PASSWORD') };
}

export function isLocalHost(host) {
  return ['127.0.0.1', 'localhost', '::1'].includes(host);
}
