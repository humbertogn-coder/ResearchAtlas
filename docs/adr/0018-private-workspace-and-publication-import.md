# 0018. Private workspaces and importing publication metadata from a file

Status: Accepted
Date: 2026-12-16

## Context

The History catalog (ADR 0014) held only synthetic records. The maintainer
asked to see his group's real publications in his own copy of the app and
authorized loading their bibliographic metadata (title, year, DOI) into his
local database. He holds a private inventory of the papers, built from the
PDFs, in a folder the repository ignores (`db/papers/`).

The project rules still apply: the public repository holds code and synthetic
data only; real records must not be mixed with demo data that the seed deletes
and recreates; demo accounts share a password and must not reach real data;
the relation of a work to the group is recorded by a person and never inferred.

The importer planned for phase 2 reads open metadata (OpenAlex or Crossref
JSON, BibTeX) with source snapshots and ingestion runs. The maintainer's data
is a list he already has, so the first importer reads a plain CSV file.

## Decision

- **`npm run workspace:add`** (`scripts/workspace.mjs`) creates a workspace
  that is not demo data, owned by a local account (ADR 0017). Demo accounts
  cannot own one. `npm run workspace:list` lists such workspaces.
- **`npm run publications:import -- --workspace <slug> --file <file.csv>`**
  (`scripts/publications.mjs`) loads a CSV file with a header row. Columns:
  `title` and `year` (or `date`) are required; `doi`, `type`, `venue`,
  `authors` (separated by `;`) and `group_relation` are optional.
  - The whole file is checked first; one problem means nothing is written.
    Problems are reported with their line numbers.
  - A row matches a stored record by DOI, or by title when one of the two has
    no DOI. Matches are updated, other rows added, and stored records missing
    from the file are left as they are. An empty `authors` or
    `group_relation` cell keeps what is stored. Importing the same file twice
    changes nothing.
  - New records get the relation "unverified" unless the file states one.
  - Records get the new source value `file` (migration 0011) and a source note
    with the file name, the date and an optional `--note`.
  - `--dry-run` reports what would change. Without `--yes` the command asks
    before writing.
  - Demo workspaces are refused, because `db:seed` deletes them.
  - The command warns when the file is inside the repository but outside the
    ignored folders.
  - One audit event per import, with the counts.
- Both commands run only against a local database (or with
  `ATLAS_ALLOW_REMOTE_DEMO=true`) and never with `NODE_ENV=production`.
- `db:seed` leaves private workspaces alone; `db:reset` already refused to run
  while one exists. Database tests remove private workspaces inside their
  rolled-back transactions, so the suites pass on a database that has one.
- The History pages show a DOI of a real record as a link, and say when no
  author list was recorded.

## Consequences

- The maintainer sees his group's publication record under History, in a
  workspace only its members can open. Row-level security already separated
  workspaces; tests confirm that demo accounts see none of the records.
- The list is only as good as the file. A list built from PDFs can have title
  or year errors; the source note says where it came from. Relations to the
  group stay unverified until a person records them.
- This is a private local database, not the institution-approved pilot
  deployment that `docs/policies/data-handling.md` asks for before full text,
  unpublished results or people's records are loaded. Only bibliographic
  metadata of published work goes in.
- Importing open metadata with source snapshots, duplicate review and editing
  records in the app remain to be built.

## Alternatives considered

- **Importing into the demo workspace.** Rejected: `db:seed` would delete the
  records, and demo accounts, whose password is shared, would see them.
- **Writing the list into the seed.** Rejected: it would publish the list in
  the public repository.
- **Waiting for the OpenAlex or Crossref importer.** Deferred: Claude has no
  web access in these sessions, and the maintainer's list already exists. The
  CSV importer is a small, tested step that the later importers can feed.
