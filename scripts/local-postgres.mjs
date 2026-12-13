#!/usr/bin/env node
// Runs a private PostgreSQL instance without Docker, for machines where the
// PostgreSQL binaries are on PATH (for example installed with
// `conda install -c conda-forge postgresql=16`).
//
//   node scripts/local-postgres.mjs start | stop | status
//
// The data directory is .local/pgdata inside the repository (ignored by git),
// or ATLAS_PGDATA_DIR when set (useful when the repository is inside a folder
// synced by OneDrive or similar, which should not sync database files).
// The server listens on 127.0.0.1 only, on ATLAS_DB_PORT.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { adminConnection, loadEnv, repoRoot } from './lib/env.mjs';

loadEnv();

const dataDir = process.env.ATLAS_PGDATA_DIR ? resolve(process.env.ATLAS_PGDATA_DIR) : join(repoRoot, '.local', 'pgdata');
const logFile = join(repoRoot, '.local', 'postgres.log');
const exe = (name) => (process.platform === 'win32' ? `${name}.exe` : name);

function run(command, args, options = {}) {
  const result = spawnSync(exe(command), args, { stdio: 'inherit', ...options });
  if (result.error?.code === 'ENOENT') {
    console.error(
      `Could not find "${command}". Install PostgreSQL 16 and make sure its bin directory is on PATH,\n` +
        'for example: conda install -c conda-forge postgresql=16\n' +
        'or use Docker instead: npm run db:up',
    );
    process.exit(1);
  }
  return result.status ?? 1;
}

const isRunning = () => spawnSync(exe('pg_ctl'), ['-D', dataDir, 'status'], { stdio: 'ignore' }).status === 0;

async function start() {
  const connection = adminConnection();
  mkdirSync(join(repoRoot, '.local'), { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    const passwordFile = join(repoRoot, '.local', 'pwfile.tmp');
    writeFileSync(passwordFile, `${connection.password}\n`, { mode: 0o600 });
    try {
      const status = run('initdb', [
        '-D', dataDir,
        '-U', connection.user,
        '-A', 'scram-sha-256',
        '-E', 'UTF8',
        '--locale=C',
        `--pwfile=${passwordFile}`,
      ]);
      if (status !== 0) process.exit(status);
    } finally {
      rmSync(passwordFile, { force: true });
    }
  }

  if (isRunning()) {
    console.log('PostgreSQL is already running.');
  } else {
    const status = run('pg_ctl', [
      '-D', dataDir,
      '-l', logFile,
      '-w',
      '-o', `-p ${connection.port} -c listen_addresses=127.0.0.1`,
      'start',
    ]);
    if (status !== 0) {
      console.error(`PostgreSQL did not start. See ${logFile}`);
      process.exit(status);
    }
  }

  // Create the application database on first start.
  const client = new pg.Client({ ...connection, database: 'postgres' });
  await client.connect();
  try {
    const { rowCount } = await client.query('select 1 from pg_database where datname = $1', [connection.database]);
    if (rowCount === 0) {
      await client.query(`create database ${pg.escapeIdentifier(connection.database)}`);
      console.log(`Created database "${connection.database}".`);
    }
  } finally {
    await client.end();
  }
  console.log(`PostgreSQL is ready on 127.0.0.1:${connection.port}. Next: npm run db:reset`);
}

const command = process.argv[2];
if (command === 'start') {
  start().catch((error) => {
    console.error(`local-postgres start failed: ${error.message}`);
    process.exit(1);
  });
} else if (command === 'stop') {
  process.exit(isRunning() ? run('pg_ctl', ['-D', dataDir, '-m', 'fast', 'stop']) : 0);
} else if (command === 'status') {
  console.log(isRunning() ? 'running' : 'stopped');
} else {
  console.error('Usage: node scripts/local-postgres.mjs <start|stop|status>');
  process.exit(2);
}
