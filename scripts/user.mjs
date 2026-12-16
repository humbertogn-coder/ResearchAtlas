#!/usr/bin/env node
// Local accounts for a local or private-demo database: add | list
//
//   npm run user:add            asks for email, name, workspace, role and password
//   npm run user:list           shows local accounts and their memberships
//
// The password is typed without echo and stored only as a scrypt hash in the
// database. It is never accepted as a command-line argument, never written to a
// file and never printed. See docs/adr/0017-local-accounts.md.
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { adminConnection, isLocalHost, loadEnv } from './lib/env.mjs';
import {
  PASSWORD_MIN_LENGTH,
  ROLE_DESCRIPTIONS,
  WORKSPACE_ROLES,
  checkDisplayName,
  checkNewPassword,
  findAccount,
  listLocalAccounts,
  listWorkspaces,
  normalizeEmail,
  upsertLocalAccount,
  usesLocalAuthShim,
} from './lib/local-accounts.mjs';
import { hashPassword } from './lib/password.mjs';

loadEnv();

class Cancelled extends Error {}

/**
 * Asks questions on a terminal; reads answers line by line when input is piped
 * (used by automated checks). A hidden question never echoes on a terminal.
 */
class Prompter {
  constructor() {
    this.interactive = Boolean(process.stdin.isTTY);
    this.lines = null;
  }

  async pipedLine(question) {
    if (this.lines === null) {
      const chunks = [];
      for await (const chunk of process.stdin) chunks.push(chunk);
      this.lines = Buffer.concat(chunks).toString('utf8').split(/\r?\n/);
    }
    process.stdout.write(`${question}\n`);
    if (this.lines.length === 0) throw new Cancelled('Input ended before every question was answered.');
    return this.lines.shift();
  }

  async ask(question, fallback = '') {
    const label = fallback ? `${question} [${fallback}]: ` : `${question}: `;
    let answer;
    if (!this.interactive) answer = await this.pipedLine(label);
    else {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      // Nothing is written before the final confirmation, so Ctrl+C can simply leave.
      rl.on('SIGINT', () => {
        rl.close();
        process.stdout.write('\nCancelled. Nothing was changed.\n');
        process.exit(130);
      });
      try {
        answer = await rl.question(label);
      } catch {
        throw new Cancelled('Cancelled.');
      } finally {
        rl.close();
      }
    }
    return answer.trim() || fallback;
  }

  async askHidden(question) {
    if (!this.interactive) return this.pipedLine(`${question}: `);
    const stdin = process.stdin;
    process.stdout.write(`${question}: `);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    return new Promise((resolve, reject) => {
      let value = [];
      const finish = (callback) => {
        stdin.off('data', onData);
        stdin.setRawMode(false);
        stdin.pause();
        process.stdout.write('\n');
        callback();
      };
      const onData = (chunk) => {
        for (const ch of Array.from(chunk)) {
          if (ch === '\r' || ch === '\n') return finish(() => resolve(value.join('')));
          if (ch === '\u0003' || ch === '\u001b') return finish(() => reject(new Cancelled('Cancelled. Nothing was changed.')));
          if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
          else if (ch >= ' ') value.push(ch);
        }
      };
      stdin.on('data', onData);
    });
  }

  async confirm(question, defaultYes) {
    const answer = (await this.ask(`${question} (${defaultYes ? 'Y/n' : 'y/N'})`)).toLowerCase();
    if (!answer) return defaultYes;
    return ['y', 'yes', 's', 'si', 'sí'].includes(answer);
  }
}

/** Ask until `check` accepts the answer; `check` returns { ok, value } or { ok: false, error }. */
async function askValid(prompter, question, fallback, check) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const result = check(await prompter.ask(question, fallback));
    if (result.ok) return result.value;
    console.log(`  ${result.error}`);
  }
  throw new Cancelled('Too many invalid answers.');
}

async function askNewPassword(prompter) {
  console.log(`  The password is not shown while you type. Use at least ${PASSWORD_MIN_LENGTH} characters, and not one you use elsewhere.`);
  for (let attempt = 0; attempt < 3; attempt++) {
    const password = await prompter.askHidden('Password');
    const confirmation = await prompter.askHidden('Type it again');
    const problem = checkNewPassword(password, confirmation);
    if (!problem) return password;
    console.log(`  ${problem}`);
  }
  throw new Cancelled('No password was set.');
}

function assertLocalDatabase() {
  const { host } = adminConnection();
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to manage accounts: NODE_ENV is "production".');
  if (!isLocalHost(host) && process.env.ATLAS_ALLOW_REMOTE_DEMO !== 'true') {
    throw new Error(`Refusing to manage accounts on non-local host "${host}". Local accounts are for local and private-demo databases.`);
  }
}

async function add(client, options) {
  assertLocalDatabase();
  if (!(await usesLocalAuthShim(client))) {
    throw new Error('This database does not use the local sign-in of ResearchAtlas. Run "npm run db:migrate" first, or, on Supabase, create accounts in Supabase Auth.');
  }
  const workspaces = await listWorkspaces(client);
  if (workspaces.length === 0) throw new Error('There are no workspaces. Run "npm run db:seed" first.');

  const prompter = new Prompter();
  if (!prompter.interactive) console.log('Reading answers from standard input (not a terminal).');
  console.log('Add a local account. It is stored only in this database, never in the repository.\n');

  const email = await askValid(prompter, 'Email', options.email ?? '', normalizeEmail);
  const existing = await findAccount(client, email);
  if (existing) console.log(`  This account already exists (created ${existing.created_at.toISOString().slice(0, 10)}). Answers below update it.`);

  const displayName = await askValid(prompter, 'Name shown to other members', options.name ?? existing?.display_name ?? '', checkDisplayName);
  const careerStage = await askValid(prompter, 'Career stage, optional (e.g. "PhD student")', existing?.career_stage ?? '', (value) =>
    value.length <= 60 ? { ok: true, value } : { ok: false, error: 'Use at most 60 characters.' },
  );

  console.log('\nWorkspaces:');
  workspaces.forEach((w, i) => console.log(`  ${i + 1}. ${w.slug}  (${w.name}${w.is_demo ? ', demo' : ''})`));
  const workspaceSlug = await askValid(prompter, 'Workspace (number or slug)', options.workspace ?? workspaces[0].slug, (value) => {
    const byNumber = /^\d+$/.test(value) ? workspaces[Number(value) - 1] : undefined;
    const match = byNumber ?? workspaces.find((w) => w.slug === value);
    return match ? { ok: true, value: match.slug } : { ok: false, error: `No workspace "${value}".` };
  });
  const currentRole = existing
    ? (await client.query('select m.role from public.workspace_memberships m join public.workspaces w on w.id = m.workspace_id where w.slug = $1 and m.user_id = $2', [workspaceSlug, existing.id])).rows[0]?.role
    : undefined;

  console.log('\nRoles:');
  for (const role of WORKSPACE_ROLES) console.log(`  ${role.padEnd(7)} ${ROLE_DESCRIPTIONS[role]}`);
  const role = await askValid(prompter, 'Role', options.role ?? currentRole ?? 'member', (value) =>
    WORKSPACE_ROLES.includes(value.toLowerCase()) ? { ok: true, value: value.toLowerCase() } : { ok: false, error: `Use one of: ${WORKSPACE_ROLES.join(', ')}.` },
  );

  let password = null;
  if (!existing || (await prompter.confirm('\nChange the password?', false))) {
    console.log('');
    password = await askNewPassword(prompter);
  }

  const action = existing ? 'Update' : 'Create';
  console.log(`\n${action} ${email} as ${role} in ${workspaceSlug}${password ? (existing ? ', with a new password' : '') : ', keeping the password'}.`);
  if (!(await prompter.confirm('Go ahead?', false))) throw new Cancelled('Nothing was changed.');

  const passwordHash = password ? hashPassword(password) : null;
  password = null;
  await client.query('begin');
  let result;
  try {
    result = await upsertLocalAccount(client, { email, displayName, careerStage: careerStage || null, workspaceSlug, role, passwordHash });
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  }

  const what = result.created ? 'Account created' : 'Account updated';
  console.log(`\n${what}: ${email}, ${role} in ${workspaceSlug} (membership ${result.membership}${result.passwordChanged ? ', password changed' : ''}).`);
  console.log('Sign in at /login of your running app (e.g. http://localhost:3000/login).');
  console.log('"npm run db:seed" keeps this account; "npm run db:reset" refuses to run while it exists.');
}

async function list(client) {
  const accounts = await listLocalAccounts(client);
  if (accounts.length === 0) {
    console.log('No local accounts. Add one with "npm run user:add".');
    return;
  }
  for (const account of accounts) {
    const state = account.disabled_at ? ' (disabled)' : '';
    console.log(`${account.email}${state}  ${account.display_name ?? '(no profile)'}  created ${account.created_at.toISOString().slice(0, 10)}`);
    if (account.memberships.length === 0) console.log('  no workspace membership');
    for (const m of account.memberships) {
      const rights = [m.canReview && 'reviews', m.canCurate && 'curates'].filter(Boolean).join(', ');
      console.log(`  ${m.workspace}: ${m.role}${m.status === 'active' ? '' : ` (${m.status})`}${rights ? `, ${rights}` : ''}`);
    }
  }
}

const commands = { add, list };
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { email: { type: 'string' }, name: { type: 'string' }, workspace: { type: 'string' }, role: { type: 'string' } },
});
const command = commands[positionals[0]];
if (!command) {
  console.error('Usage: node scripts/user.mjs <add|list> [--email ...] [--name ...] [--workspace slug] [--role role]');
  process.exit(2);
}

const client = new pg.Client(adminConnection());
try {
  await client.connect();
  await command(client, values);
} catch (error) {
  if (error instanceof Cancelled) {
    console.log(error.message);
    process.exitCode = 1;
  } else {
    console.error(`user ${positionals[0]} failed: ${error.message}`);
    process.exitCode = 1;
  }
} finally {
  await client.end().catch(() => {});
}
