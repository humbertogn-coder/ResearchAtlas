#!/usr/bin/env node
// Import publication metadata from a CSV file into a private workspace.
//
//   npm run publications:import -- --workspace <slug> --file <path.csv> [--note "..."] [--dry-run] [--yes]
//
// Columns (header row, any order): title, year (or date), and optionally doi,
// type, venue, authors (separated by ";"), group_relation. The whole file is
// checked first; if any line has a problem nothing is imported. Running the
// same file again changes nothing. See
// docs/adr/0018-private-workspace-and-publication-import.md.
//
// Keep the file outside the repository or in an ignored folder such as
// db/papers/: real publication lists must not be committed.
import { readFileSync } from 'node:fs';
import { basename, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';
import { adminConnection, loadEnv, repoRoot } from './lib/env.mjs';
import { CSV_COLUMNS, importPublications, parseCsv, validatePublicationRows } from './lib/publication-import.mjs';
import { Cancelled, Prompter, assertLocalDatabase } from './lib/prompt.mjs';

loadEnv();

const IGNORED_FOLDERS = ['db/papers/', '.local/'];

async function importFile(client, options) {
  assertLocalDatabase('import publications');
  if (!options.workspace || !options.file) {
    throw new Error('Give --workspace <slug> and --file <path.csv>. List private workspaces with "npm run workspace:list".');
  }
  const path = resolve(process.env.INIT_CWD ?? process.cwd(), options.file);
  const inRepo = relative(repoRoot, path).replace(/\\/g, '/');
  if (!inRepo.startsWith('..') && !IGNORED_FOLDERS.some((folder) => inRepo.startsWith(folder))) {
    console.log(`Note: ${inRepo} is inside the repository and not in ${IGNORED_FOLDERS.join(' or ')}. Do not commit it if it lists real publications.\n`);
  }

  const parsed = parseCsv(readFileSync(path, 'utf8'));
  const { rows, problems, warnings } = validatePublicationRows(parsed);
  if (problems.length) {
    console.log(`The file has ${problems.length} problem(s); nothing was imported.`);
    for (const problem of problems.slice(0, 40)) console.log(`  ${problem}`);
    if (problems.length > 40) console.log(`  ... and ${problems.length - 40} more.`);
    console.log(`Columns this command reads: ${CSV_COLUMNS.join(', ')}.`);
    process.exitCode = 1;
    return;
  }
  for (const warning of warnings) console.log(`  Warning: ${warning}`);

  const today = new Date().toISOString().slice(0, 10);
  const sourceNote = `Imported from ${basename(path)} on ${today}.${options.note ? ` ${options.note.trim()}` : ''}`;

  await client.query('begin');
  let committed = false;
  try {
    const counts = await importPublications(client, { workspaceSlug: options.workspace, rows, sourceNote });
    console.log(
      `${rows.length} records in the file: ${counts.created} new, ${counts.updated} changed, ${counts.unchanged} unchanged. ` +
        `${counts.untouched} record(s) already in "${options.workspace}" are not in the file and stay as they are.`,
    );
    if (options['dry-run']) {
      console.log('Dry run: nothing was written.');
      return;
    }
    if (counts.created + counts.updated === 0) {
      console.log('Nothing to change.');
      return;
    }
    if (!options.yes && !(await new Prompter().confirm(`Write these changes to "${options.workspace}"?`, false))) {
      throw new Cancelled('Nothing was changed.');
    }
    await client.query('commit');
    committed = true;
    console.log(`Done. Open History in the app with "${options.workspace}" selected.`);
  } finally {
    if (!committed) await client.query('rollback');
  }
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    workspace: { type: 'string' },
    file: { type: 'string' },
    note: { type: 'string' },
    'dry-run': { type: 'boolean' },
    yes: { type: 'boolean' },
  },
});
if (positionals[0] !== 'import') {
  console.error('Usage: node scripts/publications.mjs import --workspace <slug> --file <path.csv> [--note "..."] [--dry-run] [--yes]');
  process.exit(2);
}

const client = new pg.Client(adminConnection());
try {
  await client.connect();
  await importFile(client, values);
} catch (error) {
  if (error instanceof Cancelled) console.log(error.message);
  else console.error(`publications import failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
