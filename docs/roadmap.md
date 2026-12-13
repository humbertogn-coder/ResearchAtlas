# Roadmap

Planning aid for one part-time developer working with AI assistance. Durations
in `PROJECT_SPEC.md` are illustrative, not commitments. Each phase ends at an
exit gate; work on the next phase starts only after the maintainer has reviewed
the previous one.

## Where the project is

| Phase | Scope | State |
|---|---|---|
| 0 | Scope, ADRs, threat model, repository, synthetic fixtures, auth and row-level security | Done in sprint 1 |
| 1 | Learn graph, lessons, search, personal progress, basic home | In progress: read paths, progress and two widgets (sprint 1); content review (sprint 2) |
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
  lesson in the second workspace.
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

## Sprint 2 (this delivery)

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

## Remaining phase 1 work

Exit gate: 10 to 15 **reviewed** nodes, two interactive examples, real CRUD,
cross-tenant tests pass.

The software side of "reviewed nodes" now exists. Meeting the gate still needs
a subject expert to read the demo concepts and lessons and record real reviews;
reviews made by demo accounts do not count.

1. **Citation checks** (next smallest slice). Let a reviewer mark each
   reference of a lesson as checked against its source, with who and when, and
   show it per reference. Lesson versions are immutable, so the check is its
   own record. This closes the gap between "lesson reviewed" and "citations not
   yet checked".
2. Authoring: create and edit concepts, links and lesson versions in the app,
   with optimistic concurrency. Publishing a new lesson version resets its
   review.
3. A screen to designate reviewers (part of Settings).
4. Learning path enrollment and a per-learner "next steps" list.
5. Math rendering in lessons (KaTeX) and syntax highlighting, if reviewers ask
   for it.
6. Performance baseline for graph queries on 10k synthetic nodes and edges.
7. Verify the Windows and WSL2 setup paths on a real machine.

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
