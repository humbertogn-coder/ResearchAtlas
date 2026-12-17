// Private workspaces and publication import for a local or private-demo
// database (ADR 0018). Used by scripts/workspace.mjs and
// scripts/publications.mjs; tested in tests/db/publication-import.test.ts with
// synthetic fixtures only.
//
// The data these functions load never belongs in the repository: the commands
// read files from a folder the repository ignores (for example db/papers/) and
// write only to the database.

import { DEMO_EMAIL_DOMAIN } from '../../db/seed/demo-data.mjs';

export const PUBLICATION_TYPES = ['journal_article', 'preprint', 'conference_paper', 'thesis', 'book_chapter', 'other'];
export const GROUP_RELATIONS = ['group_led', 'collaboration', 'prior_affiliation', 'unverified'];
export const CSV_COLUMNS = ['title', 'year', 'date', 'doi', 'type', 'venue', 'authors', 'group_relation'];

const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;

// ---------------------------------------------------------------------------
// Reading a CSV file
// ---------------------------------------------------------------------------

/**
 * Parse CSV text (RFC 4180: commas, double quotes, quoted line breaks, "" for a
 * quote). Accepts a UTF-8 byte order mark and CRLF line ends. Returns the
 * header and the records, each with the line number where it starts.
 */
export function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, '');
  const rows = [];
  let field = '';
  let row = [];
  let line = 1;
  let rowLine = 1;
  let quoted = false;
  let i = 0;
  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (!(row.length === 1 && row[0] === '')) rows.push({ line: rowLine, cells: row });
    row = [];
  };
  while (i < source.length) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else {
        if (ch === '\n') line++;
        field += ch;
      }
      i++;
      continue;
    }
    if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') endField();
    else if (ch === '\r' && source[i + 1] === '\n') {
      i++;
      endRow();
      line++;
      rowLine = line;
    } else if (ch === '\n') {
      endRow();
      line++;
      rowLine = line;
    } else field += ch;
    i++;
  }
  if (quoted) throw new Error(`The file ends inside a quoted field that starts on line ${rowLine}.`);
  if (field !== '' || row.length > 0) endRow();
  if (rows.length === 0) throw new Error('The file is empty.');
  const header = rows[0].cells.map((name) => name.trim().toLowerCase());
  return { header, records: rows.slice(1) };
}

/** Same rules as packages/domain/src/publication.ts. */
export function normalizeDoi(input) {
  if (!input) return null;
  const text = String(input)
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .toLowerCase();
  return /^10\.[0-9]{4,9}\/\S+$/.test(text) && text.length <= 300 ? text : null;
}

/** Same rules as packages/domain/src/publication.ts. */
export function titleKey(title) {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function parseDate(row) {
  const date = (row.date ?? '').trim();
  const year = (row.year ?? '').trim();
  if (date) {
    const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(date);
    if (!match) return { error: `date "${date}" is not YYYY, YYYY-MM or YYYY-MM-DD` };
    const [, y, m, d] = match;
    const iso = `${y}-${m ?? '01'}-${d ?? '01'}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) return { error: `date "${date}" does not exist` };
    if (year && year !== y) return { error: `year ${year} does not match date ${date}` };
    return { publishedOn: iso, precision: d ? 'day' : m ? 'month' : 'year', year: Number(y) };
  }
  if (!/^\d{4}$/.test(year)) return { error: year ? `year "${year}" is not a four-digit year` : 'a year or a date is required' };
  return { publishedOn: `${year}-01-01`, precision: 'year', year: Number(year) };
}

/**
 * Check every record of a parsed CSV file. Returns the normalized records and
 * a list of problems (with line numbers). Nothing is imported when there is
 * any problem, so a file is loaded whole or not at all.
 */
export function validatePublicationRows({ header, records }) {
  const problems = [];
  const warnings = [];
  const unknown = header.filter((name) => !CSV_COLUMNS.includes(name));
  if (unknown.length) problems.push(`Unknown column(s): ${unknown.join(', ')}. Allowed: ${CSV_COLUMNS.join(', ')}.`);
  if (!header.includes('title')) problems.push('The file needs a "title" column.');
  if (!header.includes('year') && !header.includes('date')) problems.push('The file needs a "year" or a "date" column.');
  if (problems.length) return { rows: [], problems, warnings };

  const rows = [];
  const byDoi = new Map();
  const byTitle = new Map();
  const currentYear = new Date().getUTCFullYear();
  for (const { line, cells } of records) {
    if (cells.length !== header.length) {
      problems.push(`Line ${line}: ${cells.length} fields, the header has ${header.length}.`);
      continue;
    }
    const raw = Object.fromEntries(header.map((name, index) => [name, cells[index]]));
    const fail = (message) => problems.push(`Line ${line}: ${message}.`);
    const title = (raw.title ?? '').replace(/\s+/g, ' ').trim();
    if (title.length < 3 || title.length > 500) fail('the title must have 3 to 500 characters');
    const date = parseDate(raw);
    if (date.error) fail(date.error);
    else if (date.year < 1900 || date.year > currentYear + 1) fail(`year ${date.year} is out of range`);
    const doiText = (raw.doi ?? '').trim();
    const doi = doiText ? normalizeDoi(doiText) : null;
    if (doiText && !doi) fail(`"${doiText}" is not a DOI`);
    const type = (raw.type ?? '').trim() || 'journal_article';
    if (!PUBLICATION_TYPES.includes(type)) fail(`type "${type}" is not one of ${PUBLICATION_TYPES.join(', ')}`);
    const venue = (raw.venue ?? '').replace(/\s+/g, ' ').trim();
    if (venue.length > 300) fail('the venue must have at most 300 characters');
    const relation = (raw.group_relation ?? '').trim();
    if (relation && !GROUP_RELATIONS.includes(relation)) fail(`group_relation "${relation}" is not one of ${GROUP_RELATIONS.join(', ')}`);
    const authors = (raw.authors ?? '')
      .split(';')
      .map((name) => name.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (authors.some((name) => name.length > 200)) fail('an author name is longer than 200 characters');

    if (doi) {
      if (byDoi.has(doi)) fail(`DOI ${doi} is also on line ${byDoi.get(doi)}`);
      else byDoi.set(doi, line);
    }
    const key = titleKey(title);
    if (byTitle.has(key)) {
      const other = byTitle.get(key);
      if (!doi || !other.doi) fail(`the same title is on line ${other.line} and one of them has no DOI to tell them apart`);
      else warnings.push(`Lines ${other.line} and ${line} have the same title and different DOIs (a preprint and its article?). Both are imported.`);
    } else byTitle.set(key, { line, doi });

    rows.push({
      line,
      title,
      titleKey: key,
      doi,
      type,
      venue,
      publishedOn: date.publishedOn,
      precision: date.precision,
      groupRelation: relation || null,
      authors: authors.length ? authors : null,
    });
  }
  if (records.length === 0) problems.push('The file has a header and no records.');
  return { rows, problems, warnings };
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

const DEMO_SUFFIX = `@${DEMO_EMAIL_DOMAIN}`;

/**
 * Create a workspace that is not demo data, or update one created earlier,
 * and make the given local account its owner. Run inside a transaction.
 */
export async function saveLocalWorkspace(client, { slug, name, description = '', discipline = null, ownerEmail }) {
  if (!SLUG.test(slug ?? '')) throw new Error('The slug must be 2 to 63 characters: lower-case letters, digits and hyphens, starting with a letter or digit.');
  const cleanName = String(name ?? '').trim();
  if (cleanName.length < 1 || cleanName.length > 160) throw new Error('The name must have 1 to 160 characters.');
  const email = String(ownerEmail ?? '').trim().toLowerCase();
  if (email.endsWith(DEMO_SUFFIX)) throw new Error('Demo accounts share a password and cannot own a workspace with real data. Add your own account with "npm run user:add".');
  const owner = (await client.query('select u.id from auth.users u join public.profiles p on p.id = u.id where u.email = $1', [email])).rows[0];
  if (!owner) throw new Error(`No account "${email}". Add it first with "npm run user:add".`);

  const existing = (await client.query('select id, is_demo from public.workspaces where slug = $1', [slug])).rows[0];
  if (existing?.is_demo) throw new Error(`"${slug}" is a demo workspace. Choose another slug.`);
  let workspaceId;
  if (existing) {
    workspaceId = existing.id;
    await client.query('update public.workspaces set name = $2, description = $3, discipline = $4 where id = $1', [
      workspaceId,
      cleanName,
      description,
      discipline,
    ]);
  } else {
    workspaceId = (
      await client.query(
        'insert into public.workspaces (slug, name, description, discipline, is_demo) values ($1, $2, $3, $4, false) returning id',
        [slug, cleanName, description, discipline],
      )
    ).rows[0].id;
  }
  await client.query(
    `insert into public.workspace_memberships (workspace_id, user_id, role, status) values ($1, $2, 'owner', 'active')
     on conflict (workspace_id, user_id) do update set role = 'owner', status = 'active', updated_at = now()`,
    [workspaceId, owner.id],
  );
  await client.query(
    `insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
     values ($1, null, 'workspaces.saved_locally', 'workspace', $2, $3)`,
    [workspaceId, String(workspaceId), JSON.stringify({ tool: 'scripts/workspace.mjs', created: !existing, owner: owner.id })],
  );
  return { workspaceId, created: !existing };
}

/** Workspaces that are not demo data, with their member and publication counts. */
export async function listLocalWorkspaces(client) {
  const { rows } = await client.query(
    `select w.slug, w.name, w.created_at,
            (select count(*)::int from public.workspace_memberships m where m.workspace_id = w.id) as members,
            (select count(*)::int from public.publications p where p.workspace_id = w.id) as publications
     from public.workspaces w where not w.is_demo order by w.name`,
  );
  return rows;
}

function sameRecord(existing, row) {
  return (
    existing.title === row.title &&
    existing.type === row.type &&
    existing.venue === row.venue &&
    existing.doi === row.doi &&
    existing.published_on === row.publishedOn &&
    existing.date_precision === row.precision &&
    (row.groupRelation === null || existing.group_relation === row.groupRelation)
  );
}

/**
 * Load validated rows into a workspace that is not demo data. A row matches an
 * existing record by DOI, or else by title when one of the two has no DOI.
 * Matches are updated, other rows are added, and records that are not in the
 * file are left as they are. An empty authors or group_relation cell keeps
 * what is stored. Records one audit event for the file. Run inside a transaction.
 */
export async function importPublications(client, { workspaceSlug, rows, sourceNote }) {
  const workspace = (await client.query('select id, is_demo from public.workspaces where slug = $1', [workspaceSlug])).rows[0];
  if (!workspace) throw new Error(`No workspace "${workspaceSlug}". Create it with "npm run workspace:add".`);
  if (workspace.is_demo) throw new Error(`"${workspaceSlug}" is a demo workspace: "npm run db:seed" would delete what you import. Import into a workspace created with "npm run workspace:add".`);
  const note = String(sourceNote ?? '').trim().slice(0, 500);

  const { rows: stored } = await client.query(
    `select id, title, type, venue, doi, to_char(published_on, 'YYYY-MM-DD') as published_on, date_precision, group_relation
     from public.publications where workspace_id = $1`,
    [workspace.id],
  );
  const byDoi = new Map(stored.filter((p) => p.doi).map((p) => [p.doi, p]));
  const byTitle = new Map();
  for (const p of stored) {
    const key = titleKey(p.title);
    if (!byTitle.has(key)) byTitle.set(key, []);
    byTitle.get(key).push(p);
  }

  const counts = { created: 0, updated: 0, unchanged: 0, untouched: 0 };
  const matched = new Set();
  for (const row of rows) {
    let existing = row.doi ? byDoi.get(row.doi) : undefined;
    if (!existing) existing = (byTitle.get(row.titleKey) ?? []).find((p) => !matched.has(p.id) && (!p.doi || !row.doi));
    if (existing && matched.has(existing.id)) throw new Error(`Line ${row.line} matches a record that another line already matched.`);

    let id;
    let changed = false;
    if (existing) {
      id = existing.id;
      matched.add(id);
      if (!sameRecord(existing, row)) {
        await client.query(
          `update public.publications
           set title = $2, type = $3, venue = $4, doi = $5, published_on = $6, date_precision = $7,
               group_relation = coalesce($8, group_relation), source = 'file', source_note = $9, updated_at = now()
           where id = $1`,
          [id, row.title, row.type, row.venue, row.doi, row.publishedOn, row.precision, row.groupRelation, note],
        );
        changed = true;
      }
    } else {
      id = (
        await client.query(
          `insert into public.publications (workspace_id, title, type, published_on, date_precision, venue, doi,
                                            group_relation, source, source_note, is_demo)
           values ($1, $2, $3, $4, $5, $6, $7, coalesce($8, 'unverified')::public.group_relation, 'file', $9, false) returning id`,
          [workspace.id, row.title, row.type, row.publishedOn, row.precision, row.venue, row.doi, row.groupRelation, note],
        )
      ).rows[0].id;
      matched.add(id);
    }

    if (row.authors) {
      const current = (await client.query('select display_name from public.publication_authors where publication_id = $1 order by position', [id])).rows.map((r) => r.display_name);
      if (current.join('\u0000') !== row.authors.join('\u0000')) {
        await client.query('delete from public.publication_authors where publication_id = $1', [id]);
        for (const [index, author] of row.authors.entries()) {
          await client.query('insert into public.publication_authors (publication_id, workspace_id, position, display_name) values ($1, $2, $3, $4)', [
            id,
            workspace.id,
            index + 1,
            author,
          ]);
        }
        changed = true;
      }
    }
    counts[!existing ? 'created' : changed ? 'updated' : 'unchanged']++;
  }
  counts.untouched = stored.filter((p) => !matched.has(p.id)).length;

  await client.query(
    `insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
     values ($1, null, 'publications.imported_from_file', 'workspace', $2, $3)`,
    [workspace.id, String(workspace.id), JSON.stringify({ tool: 'scripts/publications.mjs', rows: rows.length, ...counts, note })],
  );
  return counts;
}
