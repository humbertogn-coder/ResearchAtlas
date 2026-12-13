import { existsSync } from 'node:fs';
import { join } from 'node:path';
import dotenv from 'dotenv';

// Test commands are run from the repository root (see package.json scripts).
const envFile = join(process.cwd(), '.env');
if (existsSync(envFile)) dotenv.config({ path: envFile, quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Tests need ${name}. Run "npm run setup" and "npm run db:reset" first.`);
  return value;
}

const database = {
  host: process.env.ATLAS_DB_HOST ?? '127.0.0.1',
  port: Number(process.env.ATLAS_DB_PORT ?? 54329),
  database: process.env.ATLAS_DB_NAME ?? 'researchatlas',
};

export const adminConnection = () => ({
  ...database,
  user: process.env.ATLAS_DB_ADMIN_USER ?? 'postgres',
  password: required('ATLAS_DB_ADMIN_PASSWORD'),
});

/** The same low-privilege login role the web app uses. */
export const appConnection = () => ({ ...database, user: 'atlas_app', password: required('ATLAS_DB_APP_PASSWORD') });

export const demoPassword = () => required('DEMO_USER_PASSWORD');

/** Base URL of a running web app for API and end-to-end tests. */
export const baseUrl = () => (process.env.ATLAS_TEST_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const demo = {
  northOwner: 'owner.north@atlas-demo.example',
  northPi: 'pi.north@atlas-demo.example',
  northStudent: 'student.north@atlas-demo.example',
  visitor: 'visitor@atlas-demo.example',
  harborPi: 'pi.harbor@atlas-demo.example',
  harborStudent: 'student.harbor@atlas-demo.example',
} as const;

export const workspaces = { north: 'northfield-materials', harbor: 'harbor-biophysics' } as const;
