# Roadmap

Planning aid for one part-time developer working with AI assistance. Durations
in `PROJECT_SPEC.md` are illustrative, not commitments. Each phase ends at an
exit gate; work on the next phase starts only after the maintainer has reviewed
the previous one.

## Where the project is

| Phase | Scope | State |
|---|---|---|
| 0 | Scope, ADRs, threat model, repository, synthetic fixtures, auth and row-level security | Done in sprint 1 |
| 1 | Learn graph, lessons, search, personal progress, basic home | In progress: read paths, progress and two widgets (sprint 1); content review (sprint 2); citation checks (sprint 3); authoring of concepts and links, expanded teaching content (sprint 4); lesson authoring (sprint 5) |
| 2 | Publication catalog, timeline, extraction pilot | Not started |
| 3 | Projects, research log, evidence, files, team view, settings | Not started |
| 4 | Compute monitor, parsers, estimates | Not started |
| 5 | Grounded assistant, briefings, incremental ingestion | Not started |
| 6 | Reusable deployment, second lab, evaluation | Not started |

## Sprint 1

Goal: one small, real vertical slice from the database to the browser.

Delivered:

- Repository scaffold, pinned dependencies, single SQL migration history, CI definition.
- Authentication, workspace selection and default-deny row-level security.
- Two isolated synthetic workspaces with owner, PI, member and guest accounts.
- Home and Learn: learning path, concept map with list alternative, lesson
  pages, saved personal progress, search, two interactive widgets.
- Fifteen concept nodes and four lessons in the pilot-style workspace; a fifth
  lesson in the second workspace (expanded in sprint 4).
- Negative authorization tests at database, API and browser level.

### Sprint 1 acceptance checklist (spec section 13)

| Item | State |
|---|---|
| Local startup documented for Windows/WSL2 and Linux with `.env.example` and synthetic seed | Documented. Verified on Linux only |
| Two workspaces; mock PI, student and guest; default-deny isolation verified | Done, covered by tests |
| Home, Learn graph and list, lesson detail, progress saving; other modules marked as upcoming | Done |
| Three introductory lessons (Python/Linux, DFT basics, kMC event selection); prerequisite schema; two widgets | Done (four lessons in the first workspace) |
| Seed records clearly synthetic; no real corpus | Done |
| Test proof: login and role isolation, cross-workspace denial, progress persistence, keyboard graph alternative, no hardcoded credentials | Done locally; secret scan is defined in CI but has not run yet |
| CI and README with architecture, limitations, next sprint and actual test results | Written; CI has not run because nothing has been pushed |

### Assumptions made in sprint 1

1. The local auth shim is acceptable for development and CI. A pilot will use
   Supabase Auth or institutional SSO (ADR 0003).
2. Lessons are workspace content authored in the repository for now. In-app
   authoring and review come later in phase 1.
3. Learning progress is private to the learner, for every role.
4. `packages/ui` and `packages/graph` are extracted when a second consumer
   exists, not before (ADR 0001).
5. Demo lesson content is original and unreviewed; a subject expert must review
   it before it is presented as reliable.
6. No license has been chosen for code or content.

## Sprint 2

Goal: the first write path to curated content, the review workflow.

Delivered:

- Reviewers: the PI by role, other members by per-workspace designation.
- `app.review_content`, the single write path: marks a concept, a link or a
  lesson as reviewed, or reopens it, and keeps an append-only history with
  reviewer, time, note and a self-review marker.
- Review queue for reviewers, review panel and history on lesson pages, and the
  reviewer and time shown wherever a status appears.
- A lesson review is tied to the lesson version and warns about unchecked
  citations.
- Negative tests at database, API and browser level for every role.
- Database tests no longer depend on a freshly seeded database.

Assumptions made in sprint 2 (ADR 0007):

1. Owner and admin do not review unless designated.
2. Self-review is allowed and marked in the history.
3. Guests see that a record is reviewed and when, not by whom.
4. Reviewing a lesson does not verify its citations.

## Sprint 3

Goal: make the state of every citation explicit and attributable.

Delivered:

- `reference_checks`: an append-only record per citation and lesson version,
  written only through `app.check_reference`.
- Outcomes: confirmed, problem (with a required description), withdrawn.
- Lesson pages show the state of each citation, who recorded it and when, and
  give reviewers the controls next to the citation; a history lists every check.
- Counts of confirmed citations in Learn, the review queue and the lesson
  review form.
- The lesson body can no longer declare a citation as checked.
- Negative tests at database, API and browser level.

Assumptions made in sprint 3 (ADR 0008):

1. Whoever can read a lesson can see the state of its citations, including a
   reported problem.
2. Citation checks and lesson review are independent; neither blocks the other.
3. A check belongs to one lesson version.

## Sprint 4

Goal: let a group maintain its own concept map, and widen the demo teaching
content to the simulation methods of the pilot ontology.

Delivered:

- Authoring: curators create, edit and delete concepts and create and delete
  links, through checked database functions; version history, optimistic
  concurrency, review reset on edit, prerequisite-loop detection, audit events.
- Concept pages with an edit form, a link editor and the edit history.
- Teaching content: 44 concepts (from 15), 69 links, 11 lessons (from 4) and a
  second learning path, "Simulation methods for battery materials". New
  lessons: electrode potentials and the Nernst equation, Butler–Volmer
  kinetics, nudged elastic band, ab initio molecular dynamics, diffusion from
  mean squared displacement, machine-learned potentials, and a continuum
  diffusion solver. Each has a tested Python example.
- "Material or system" as a fourth kind of map node.
- Seed counts used by tests live in one file and are checked against the
  database.

Assumptions made in sprint 4 (ADR 0009):

1. Curating and reviewing are separate rights; the PI holds both.
2. A link cannot be edited, only removed and added again.
3. The new content follows the ontology in the specification, not any real
   group's publications. Topic summaries are deliberately general.

## Sprint 5 (this delivery)

Goal: let a group write and correct its own lessons.

Delivered:

- `app.create_lesson`, `app.publish_lesson_version`, `app.delete_lesson`:
  immutable versions, optimistic concurrency, body validated and rebuilt in
  the database, audit events.
- A new version starts as a draft with unchecked citations; earlier versions,
  reviews and checks stay in the history.
- Lesson form (new lesson from a concept's page, edit from the lesson page),
  list of versions on the lesson, and a note to learners whose progress was
  recorded on an earlier version.
- Negative tests at database, API and browser level, including two editors
  publishing at the same time.

Assumptions made in sprint 5 (ADR 0010):

1. Any change publishes a new version and resets the review, including a typo.
2. Citation checks are not carried over to a new version.
3. A lesson keeps its concept for life.

## Remaining phase 1 work

Exit gate: 10 to 15 **reviewed** nodes, two interactive examples, real CRUD,
cross-tenant tests pass.

Concepts, links and lessons now have real create, read, update and delete,
review and citation checks. What remains for the gate is not software: a
subject expert must read the demo content, look up the thirty citations and
record real reviews and checks. Anything recorded by demo accounts does not
count. **Phase 1 should be reviewed by the maintainer before phase 2 starts.**

Smaller items that can follow or wait:

1. A screen to designate reviewers and curators (first part of Settings).
2. Editing learning paths.
3. Markdown preview and saved drafts in the lesson form; opening and comparing
   earlier versions.
4. Math rendering in lessons (KaTeX) and syntax highlighting.
5. A less dense full-map view, and a performance baseline for graph queries on
   10k synthetic nodes and edges.
6. Verify the Windows and WSL2 setup paths on a real machine, and the GitHub
   Actions runs.

## Phase 2 preview: History

Only after phase 1 is reviewed, and only with explicit approval for any real
corpus:

- Metadata-first ingestion (OpenAlex, Crossref) into a canonical public
  bibliographic layer, with snapshots, retries and idempotency.
- Deduplication with manual review of ambiguous matches.
- A curated pilot of 20 to 30 publications with source anchors and a coverage
  report. Publication coauthorship is never treated as group membership, and a
  shared method is labelled a thematic neighbor unless lineage is documented.
- Synthetic publication fixtures first, so the pipeline is testable without
  any real data in the repository.

## Later phases

See `PROJECT_SPEC.md` sections 6 to 8 and 11. Standing constraints: no live HPC
connection without site approval; no automated personnel judgments; AI output
is optional, budgeted, cited and reviewed before it changes any record.

## Decisions waiting for the maintainer

- License for the software and, separately, for educational content.
- Whether `PROJECT_SPEC.md` and `AGENT_PROMPT.md` should be public as they are:
  they name the intended pilot institution and link a faculty profile before
  any approval exists.
- Hosting and auth provider for a pilot (managed Supabase, self-hosted, SSO).
- Who reviews demo lessons and references, and whether reviews should require
  a second person.
