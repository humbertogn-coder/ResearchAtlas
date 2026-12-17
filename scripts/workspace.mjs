#!/usr/bin/env node
// Private workspaces for a local or private-demo database: add | list
//
//   npm run workspace:add       asks for slug, name, description and owner
//   npm run workspace:list      shows the workspaces that are not demo data
//
// A workspace made here is not demo data: `db:seed` leaves it alone and
// `db:reset` refuses to run while it exists. Only its members see it. See
// docs/adr/0018-private-workspace-and-publication-import.md.
import { parseArgs } from 'node:util';
import pg from 'pg';
import { adminConnection, loadEnv } from './lib/env.mjs';
import { listLocalAccounts, normalizeEmail } from './lib/local-accounts.mjs';
import { listLocalWorkspaces, saveLocalWorkspace } from './lib/publication-import.mjs';
import { Cancelled, Prompter, askValid, assertLocalDatabase } from './lib/prompt.mjs';

loadEnv();

const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;

async function add(client, options) {
  assertLocalDatabase('create workspaces');
  const accounts = await listLocalAccounts(client);
  if (accounts.length === 0) throw new Error('There is no local account to own the workspace. Add yours first with "npm run user:add".');

  const prompter = new Prompter();
  if (!prompter.interactive) console.log('Reading answers from standard input (not a terminal).');
  console.log('Add a private workspace. Only its members see it; demo accounts cannot join it.\n');

  const slug = await askValid(prompter, 'Short name for addresses (slug, e.g. "my-group")', options.slug ?? '', (value) =>
    SLUG.test(value) ? { ok: true, value } : { ok: false, error: 'Use 2 to 63 lower-case letters, digits and hyphens.' },
  );
  const existing = (await client.query('select name, description, discipline, is_demo from public.workspaces where slug = $1', [slug])).rows[0];
  if (existing?.is_demo) throw new Error(`"${slug}" is a demo workspace. Choose another slug.`);
  if (existing) console.log(`  This workspace already exists. Answers below update it.`);

  const name = await askValid(prompter, 'Name shown in the app', options.name ?? existing?.name ?? '', (value) =>
    value.length >= 1 && value.length <= 160 ? { ok: true, value } : { ok: false, error: 'Use 1 to 160 characters.' },
  );
  const description = await prompter.ask('Description, optional', options.description ?? existing?.description ?? '');
  const discipline = await prompter.ask('Discipline, optional (e.g. "Computational materials science")', existing?.discipline ?? '');
  const defaultOwner = options.owner ?? (accounts.length === 1 ? accounts[0].email : '');
  const ownerEmail = await askValid(prompter, 'Owner (e-mail of a local account)', defaultOwner, (value) => {
    const email = normalizeEmail(value);
    if (!email.ok) return email;
    return accounts.some((account) => account.email === email.value)
      ? email
      : { ok: false, error: `No local account "${email.value}". Local accounts: ${accounts.map((a) => a.email).join(', ')}.` };
  });

  console.log(`\n${existing ? 'Update' : 'Create'} workspace "${name}" (${slug}) owned by ${ownerEmail}.`);
  if (!(await prompter.confirm('Go ahead?', false))) throw new Cancelled('Nothing was changed.');

  await client.query('begin');
  try {
    const result = await saveLocalWorkspace(client, { slug, name, description, discipline: discipline || null, ownerEmail });
    await client.query('commit');
    console.log(`\nWorkspace ${result.created ? 'created' : 'updated'}: ${slug}. Choose it with the workspace switcher in the app.`);
    console.log(`Load publications with: npm run publications:import -- --workspace ${slug} --file <file.csv>`);
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function list(client) {
  const workspaces = await listLocalWorkspaces(client);
  if (workspaces.length === 0) {
    console.log('No workspaces besides the demo ones. Add one with "npm run workspace:add".');
    return;
  }
  for (const w of workspaces) console.log(`${w.slug}  ${w.name}  (${w.members} member(s), ${w.publications} publication(s), created ${w.created_at.toISOString().slice(0, 10)})`);
}

const commands = { add, list };
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { slug: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, owner: { type: 'string' } },
});
const command = commands[positionals[0]];
if (!command) {
  console.error('Usage: node scripts/workspace.mjs <add|list> [--slug ...] [--name ...] [--description ...] [--owner email]');
  process.exit(2);
}

const client = new pg.Client(adminConnection());
try {
  await client.connect();
  await command(client, values);
} catch (error) {
  if (error instanceof Cancelled) console.log(error.message);
  else console.error(`workspace ${positionals[0]} failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
