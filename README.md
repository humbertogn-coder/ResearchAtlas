# ResearchAtlas

A research operating system for academic research groups: one place for what a
lab teaches, what it has published, what it is working on and how its
calculations are going, with permissions enforced per workspace and per project.

**Status: early development, five vertical slices.** Two modules work today,
Home and Learn. Everything else is on the roadmap and is labelled *Planned* in
the app. The repository contains code and **synthetic demo data only**. It has
not had a security review; do not put real research data into it.

ResearchAtlas is an independent project. It is not sponsored or endorsed by any
university or research group.

## What works today

- Sign-in, two isolated demo workspaces, a workspace switcher, and four roles
  (owner, PI, member, guest) enforced by PostgreSQL row-level security.
- **Home**: your workspace and role, your next lesson, the projects your
  account can see, and a plain statement of what your role can and cannot see.
- **Learn**:
  - a concept map of prerequisites (Cytoscape.js), limited to a neighborhood of
    one or two links by default, with filters;
  - the same information as a table for keyboard and screen reader use;
  - lessons with Concept, Theory, Code, Example and References sections;
  - personal progress saved in the database and visible only to the learner;
  - a small learning path;
  - two interactive examples: an Arrhenius rate calculator and a step-by-step
    kinetic Monte Carlo event selection.
- **Content review**: the PI, and members designated as reviewers, mark
  concepts, links and lessons as reviewed or reopen them. Every decision is
  kept in an append-only history, and the reviewer and time are shown next to
  the record. A lesson review is tied to the lesson version.
- **Authoring**: the PI, and members designated as curators, add, edit and
  delete concepts and the links between them. Every edit is a new version with
  a history, an edit returns the record to draft, and a link needs a stated
  reason.
- **Lesson authoring**: curators write a lesson for a concept and publish new
  versions. Versions are immutable; a new one starts as a draft with unchecked
  citations, and earlier versions stay in the history.
- **Demo teaching content**: 44 concepts and 11 lessons on the simulation
  methods of a computational materials group (electronic structure, molecular
  dynamics, kinetic Monte Carlo, machine-learned potentials, continuum models,
  electrochemistry) and on battery topics, with two learning paths.
- **Citation checks**: next to each reference of a lesson, a reviewer records
  that it was compared with its source, or reports a problem with it. Readers
  see the state, who recorded it and when. A lesson cannot declare its own
  citations as checked.
- Search over the concepts and lessons you are allowed to read.
- Light and dark themes, responsive layout, loading, empty and error states.

Not built: History, Projects, Library, Compute, Team, Assistant, Settings,
editing learning paths, managing members, file storage, any HPC connection,
any AI function.

## Requirements

- Node.js 22 or newer (npm included)
- PostgreSQL 16, either through Docker or installed locally
- Python 3.9 or newer (only for the tests of the lesson code examples)
- Git

## Run it locally

The commands are the same on Linux, WSL2, macOS and Windows. Run them from the
repository root.

### Option A: Anaconda Prompt on Windows (no Docker)

```bat
conda create -n researchatlas -c conda-forge nodejs=22 postgresql=16 python=3.12
conda activate researchatlas

npm ci
npm run setup
npm run db:local:start
npm run db:reset
npm run dev
```

`db:local:start` creates a private PostgreSQL data directory in `.local/` and
starts a server that listens on `127.0.0.1` only. Stop it with
`npm run db:local:stop`.

### Option B: Docker for the database (Linux, WSL2, macOS, Docker Desktop)

```bash
npm ci
npm run setup
npm run db:up
npm run db:reset
npm run dev
```

Stop the database with `npm run db:down`.

### Then

Open <http://localhost:3000>. Sign in with a demo account:

| Email | Role |
|---|---|
| `student.north@atlas-demo.example` | Member of the materials demo workspace |
| `pi.north@atlas-demo.example` | Principal investigator of the materials demo workspace |
| `owner.north@atlas-demo.example` | Owner of the materials demo workspace |
| `visitor@atlas-demo.example` | Guest in the materials workspace, member of the biophysics one |
| `pi.harbor@atlas-demo.example` | Principal investigator of the biophysics demo workspace |
| `student.harbor@atlas-demo.example` | Member of the biophysics demo workspace |

All demo accounts share one password. It is generated on your machine by
`npm run setup`: look for `DEMO_USER_PASSWORD` in the `.env` file.

### What the commands do

| Command | Effect |
|---|---|
| `npm run setup` | Creates `.env` from `.env.example` with freshly generated secrets. Never overwrites an existing `.env` |
| `npm run db:up` / `db:down` | Starts or stops PostgreSQL 16 in Docker, bound to `127.0.0.1:54329` |
| `npm run db:local:start` / `db:local:stop` | Same without Docker, using `initdb` and `pg_ctl` from PATH |
| `npm run db:migrate` | Applies new files from `db/migrations` |
| `npm run db:seed` | Reloads the synthetic demo data (idempotent) |
| `npm run db:reset` | Drops the application schemas, migrates and seeds. Refuses to run on a non-local database or over non-demo data |
| `npm run dev` | Development server on port 3000 |
| `npm run build` then `npm run start` | Production build and server |
| `npm run start:private` | Production server bound to `127.0.0.1`, for showing a demo through a tunnel |

### Show it to someone else

To let a few people try the synthetic demo without deploying anything, see
[docs/deploy/private-demo.md](docs/deploy/private-demo.md): the app keeps
running on your computer and a Cloudflare quick tunnel gives it a temporary
address.

### Notes for Windows

- If the repository is inside a OneDrive folder, OneDrive will try to sync
  `node_modules` and `.next`, which is slow and can lock files. Pause syncing
  while developing or keep the working copy outside OneDrive.
- `.gitattributes` forces LF line endings. Let Git manage them.
- The Windows paths above were written from documentation and have not been
  executed on a Windows machine yet (see "Verification status").

## Tests

```bash
npm run check          # lint, typecheck, unit tests, lesson example tests, database authorization tests
```

The API and end-to-end tests need a running app with the seeded database:

```bash
npm run build
npm run start          # leave running; in a second terminal:
npm run test:api
npx playwright install chromium   # once
npm run test:e2e
```

| Suite | Command | What it proves |
|---|---|---|
| Unit | `npm run test:unit` | Widget numerics, request schemas, graph helpers, number formatting |
| Lesson examples | `npm run test:content` | The Python code shown in lessons runs and gives the stated results |
| Database | `npm run test:db` | Default deny, workspace isolation, guest and PI limits, owner-only progress, cross-workspace constraints, and who can author, review and check citations. Each test runs in a rolled-back transaction and does not depend on a fresh seed |
| API | `npm run test:api` | Authentication, forged sessions, CSRF checks, cross-tenant 404s, input validation, progress persistence, and authoring, review and citation-check permissions and conflicts |
| End-to-end | `npm run test:e2e` | Sign-in, role-aware screens, progress across reloads and sessions, keyboard list alternative, widgets, cross-tenant denial, the authoring, review and citation-check workflows for PI, member and guest, automated accessibility checks |

The API and end-to-end tests change the demo accounts' lesson progress, the
review status of demo content and the state of its citations, and put all three
back afterwards. Authoring tests work only on concepts and lessons they create
and delete. The append-only histories and the audit log keep the extra
entries. `npm run db:reset`
returns everything to the seed state.
To test against another address, set `ATLAS_TEST_BASE_URL`.

### Verification status

Results of the last full run before this commit, on Linux (Node.js 22.23,
PostgreSQL 16.15, Chrome 158), from a clean copy of the repository:

| Step | Result |
|---|---|
| `npm ci` | Installed; `npm audit` reported 0 known vulnerabilities |
| `npm run setup`, `db:local:start`, `db:reset` | Database created, 6 migrations applied, demo data loaded |
| `npm run lint` | No findings |
| `npm run typecheck` | No errors |
| `npm run test:unit` | 76 of 76 passed |
| `npm run test:content` | 65 of 65 passed |
| `npm run test:db` | 111 of 111 passed, on the fresh seed and again after the API and end-to-end runs |
| `npm run build` | Succeeded |
| `npm run test:api` | 64 of 64 passed |
| `npm run test:e2e` | 32 of 32 passed (Chrome) |

As a check on the tests themselves, the curator rule was loosened to every
member: 7 database tests then failed, and passed again once it was restored.
Earlier slices were checked the same way.

Not verified:

- Setup and tests on Windows (Anaconda Prompt) and on WSL2.
- `npm run db:up` (Docker Compose): the Compose file was written but Docker was
  not available where the project was built. The database tests were run
  against PostgreSQL started with `npm run db:local:start` instead.
- The GitHub Actions workflow, including the secret scan: the repository has
  been pushed, but the result of the run was not available when this was
  written. Check the Actions tab.
- The Cloudflare tunnel steps in `docs/deploy/private-demo.md`: the app was
  tested with the requests a tunnel sends, but `cloudflared` itself was not run.
- Running the schema on a Supabase project.
- Browsers other than Chrome; real assistive technology (only automated checks
  and keyboard tests were run).
- Performance at scale: no load or large-graph measurements exist yet.

## Architecture in one paragraph

A modular monolith: a Next.js application (`apps/web`) serves the UI and a
versioned JSON API, shared schemas and numerical logic live in
`packages/domain`, and PostgreSQL holds the data with row-level security on
every table. The web app connects with a role that has no privileges until it
switches, inside each transaction, to the role of the signed-in user; the
database then decides what that user can see. SQL files in `db/migrations` are
the only definition of the schema.

- [Architecture](docs/architecture.md)
- [Decision records](docs/adr/README.md)
- [Threat model and known gaps](docs/threat-model.md)
- [Permissions](docs/policies/permissions.md), [privacy and fair use](docs/policies/privacy-and-fair-use.md), [data handling](docs/policies/data-handling.md)
- [API](docs/api.md)
- [Roadmap](docs/roadmap.md)
- [Product specification](PROJECT_SPEC.md)

## Repository layout

```text
apps/web/            Next.js UI and /api/v1
packages/domain/     Shared schemas, authorization vocabulary, widget numerics
db/migrations/       PostgreSQL schema and row-level security (single source)
db/bootstrap/        Local stand-in for the Supabase auth platform
db/seed/             Synthetic demo data
content/learning/    Lesson sources and tested code examples
scripts/             Setup, migrations, seed, local PostgreSQL
tests/               Database, API and end-to-end tests
infra/               Docker Compose for the local database
docs/                Architecture, decisions, policies, roadmap
workers/ connectors/ notebooks/   Placeholders for later phases
```

## Known limitations

- The local authentication is a development shim: no password reset, no MFA, no
  single sign-on, and sessions cannot be revoked before they expire (8 hours).
- Reviewers and curators are designated in the database; there is no screen
  for it.
- The lesson form has no Markdown preview and no saved drafts, and earlier
  versions of a lesson are listed but cannot be opened or compared.
- Any edit to a lesson, even a typo, publishes a new version and resets its
  review and citation checks.
- The demo content follows the ontology in the specification. It is general
  teaching material, not a description of any group's research, and it was
  written without consulting any group's publications.
- The full concept map (44 nodes) is dense; the neighborhood view is the one
  meant for reading.
- The demo lessons are original drafts. No subject expert has reviewed them and
  no citation has been compared with its source by a person. Reviews and
  citation checks recorded by demo accounts do not change that, and the app
  says so.
- A reported problem with a citation is shown to readers, but the citation
  itself cannot be corrected in the app yet.
- Lesson equations are plain text; there is no math typesetting or syntax
  highlighting.
- Failed sign-in limiting is per process and per account.
- No Content-Security-Policy header yet.
- Lists are bounded rather than paginated.

The full list, with the plan for each item, is in
[docs/threat-model.md](docs/threat-model.md).

## Next step

Phase 1 now has its software: learning content can be read, written, reviewed
and its citations checked, per workspace. Before phase 2 (publication history)
the maintainer should review phase 1, and a subject expert should review the
demo content. The next small slices are a screen to designate reviewers and
curators, and editing learning paths. See [docs/roadmap.md](docs/roadmap.md).

## License

No license has been chosen yet. Until one is added, the code and the
educational content are not licensed for reuse. Third-party dependencies keep
their own licenses.

## Citation

See [CITATION.cff](CITATION.cff).
