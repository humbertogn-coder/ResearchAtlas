import 'server-only';
import { Pool, type PoolClient } from 'pg';
import { databaseConfig } from './config';

/**
 * Database access for the web app.
 *
 * The app connects as `atlas_app`, a login role with no privileges of its own.
 * Every unit of work runs in a transaction that first switches to one of two
 * roles:
 *
 *   - `authenticated` (asUser): row-level security decides what the signed-in
 *     user may see, based on the transaction-local `request.jwt.claims`.
 *   - `atlas_auth` (asAuthService): may only read credentials and write
 *     sign-in audit events. Used by the login route and nowhere else.
 *
 * A query issued without one of these wrappers fails with "permission denied",
 * so a forgotten wrapper cannot leak data.
 */

export type Db = Pick<PoolClient, 'query'>;

const globalForPool = globalThis as typeof globalThis & { __atlasPool?: Pool };

function pool(): Pool {
  if (!globalForPool.__atlasPool) {
    globalForPool.__atlasPool = new Pool({
      ...databaseConfig(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 10_000,
      application_name: 'researchatlas-web',
    });
    globalForPool.__atlasPool.on('error', (error) => {
      console.error(JSON.stringify({ level: 'error', event: 'db.pool_error', message: error.message }));
    });
  }
  return globalForPool.__atlasPool;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function inRole<T>(
  role: 'authenticated' | 'atlas_auth',
  claims: Record<string, string> | null,
  readOnly: boolean,
  fn: (db: Db) => Promise<T>,
): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query(readOnly ? 'begin read only' : 'begin');
    // Role names are compile-time constants, never user input.
    await client.query(`set local role ${role}`);
    if (claims) {
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    }
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export function asUser<T>(userId: string, fn: (db: Db) => Promise<T>, options: { readOnly?: boolean } = {}): Promise<T> {
  if (!UUID.test(userId)) throw new Error('asUser requires a user id');
  return inRole('authenticated', { sub: userId, role: 'authenticated' }, options.readOnly ?? false, fn);
}

export function asAuthService<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  return inRole('atlas_auth', null, false, fn);
}
