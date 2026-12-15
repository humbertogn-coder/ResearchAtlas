# Architecture

Status: describes the code in this repository after the fifth vertical slice
(phase 0, Learn, content review, citation checks, and authoring of concepts,
links and lessons). Sections marked *planned* describe intent,
not software. `PROJECT_SPEC.md` is the source of truth for scope.

## 1. System at a glance

```text
Browser
  │  HTTPS, session cookie (HttpOnly, SameSite=Lax)
  ▼
apps/web  Next.js (App Router)
  ├─ pages (server components) ─┐
  ├─ /api/v1 route handlers ────┼─► src/server/repos  (SQL, workspace-scoped)
  └─ client components          │        │
     (map, widgets, progress)   │        ▼
                                │   src/server/db.ts
packages/domain                 │   BEGIN; SET LOCAL ROLE authenticated;
  schemas, authorization        │   set_config('request.jwt.claims', …)
  vocabulary, widget numerics ◄─┘        │
                                         ▼
                              PostgreSQL 16
                              row-level security on every table
                              db/migrations = single schema source
```

ResearchAtlas is a **modular monolith**: one web application, one database,
one migration history. Python workers, HPC connectors and AI functions are
planned as separate *modules* of the same system, not separate services
(ADR 0001).

## 2. Repository layout

| Path | Contents | State |
|---|---|---|
| `apps/web` | Next.js UI and `/api/v1` | built |
| `packages/domain` | Zod schemas, roles and access vocabulary, graph helpers, Arrhenius and kMC numerics | built |
| `db/migrations` | Canonical PostgreSQL schema and row-level security | built |
| `db/bootstrap` | Local stand-in for the Supabase platform (`auth` schema, roles) | built |
| `db/seed` | Synthetic demo fixtures | built |
| `content/learning` | Lesson sources and tested code examples | built |
| `scripts` | Environment setup, migrations, seed, local PostgreSQL | built |
| `tests/db`, `tests/api`, `tests/e2e` | Authorization, HTTP and browser tests | built |
| `infra` | Docker Compose for the local database | built |
| `workers/science`, `connectors/hpc`, `notebooks` | Placeholders with a README | planned |
| `packages/ui`, `packages/graph` | Named in the spec; extracted when a second consumer exists | deferred (ADR 0001) |

## 3. Request lifecycle and authorization

1. **Session.** Sign-in verifies the password and sets a signed JWT (HS256,
   8 hours) in an HttpOnly cookie. The token carries the user id and email only.
2. **Context.** `src/server/context.ts` reads the session and loads the user's
   profile and active memberships *from the database, as that user*. The
   workspace cookie is a preference; it is honored only if it names a workspace
   the user is an active member of. A tenant id supplied by the client is never
   trusted on its own.
3. **Database access.** The app connects as `atlas_app`, a login role with no
   privileges (`NOINHERIT`). Each unit of work runs in a transaction that
   switches to `authenticated` and sets `request.jwt.claims`. Policies read the
   identity through `auth.uid()`. A query issued outside this wrapper fails
   with "permission denied", so a forgotten wrapper cannot leak data.
4. **Queries.** Repository functions always filter by the active
   `workspace_id` in addition to what row-level security enforces.
5. **API rules.** `src/server/http.ts` wraps every route handler: uniform error
   body, same-origin check on state-changing methods, input validation with the
   shared Zod schemas, no internal error text in responses, `no-store` caching.

A record the caller may not see is reported exactly like a record that does not
exist (HTTP 404 for a lesson, zero rows in a list).

### Roles

| Workspace role | Reads |
|---|---|
| owner, admin, pi, member | Records shared with the workspace, plus projects they belong to. The PI, and members designated as reviewers or curators, can review content and edit the concept map |
| guest | Only records explicitly shared with guests |

Project roles (lead, editor, reviewer, viewer) decide access to restricted
projects. A workspace role, including PI, owner and admin, never opens a
restricted project by itself. "Student" and "postdoc" are descriptive profile
fields and take no part in authorization. See `docs/policies/permissions.md`.

### Access levels on content

`personal` (creator only), `project` (members of the project), `workspace`
(full members), `guest_shared` (members and guests). One SQL function,
`app.can_read`, implements the rule for every content table. An edge of the
graph is visible only if the edge and both of its endpoints are.

## 4. Data model

Implemented tables:

| Domain | Tables |
|---|---|
| Identity | `auth.users` (local shim), `profiles`, `workspaces`, `workspace_memberships`, `projects`, `project_memberships` |
| Science | `entities`, `entity_versions`, `relationships`, `review_decisions`, `reference_checks` (with the view `reference_check_state`) |
| Training | `lessons`, `lesson_versions`, `learning_paths`, `path_steps`, `lesson_progress` |
| Operations | `audit_events` (sign-in, review, citation check and authoring events) |

### Conventions

- UUID primary keys, `created_at` and `updated_at`, typed enums for states.
- Every workspace-scoped row has `workspace_id`. A parent table exposes
  `unique (id, workspace_id)` and children reference that pair, which makes a
  cross-workspace reference a foreign-key violation.
- Row-level security is enabled on every table; no policy means no access.
  Nothing is granted to `PUBLIC`.
- Content carries `review_status`, `origin` and `is_demo`. Seeded demo content
  is `draft` with origin `demo_seed`.
- Published lesson versions are immutable; a correction is a new version.
- Relationships keep scientific time (`valid_from`, `valid_to`, both optional)
  separate from record time (`created_at`), and an AI-proposed edge cannot be
  stored without `origin_detail` (model, version, prompt version).

### The graph is a view

Nodes are rows of `entities`; edges are rows of `relationships` with an
explicit type (`requires`, `uses`, `related_to`, …). A lesson teaches the
concept in `lessons.concept_id`. `GET /api/v1/graph/neighborhood` returns a
bounded neighborhood: at most two hops and sixty nodes, with a `truncated`
flag. No graph database is involved.

### Content review

Concepts, links and lessons start as `draft`. A reviewer (the PI, or a member
designated with `workspace_memberships.can_review`) marks a record as reviewed
or reopens it. The only write path is the SQL function `app.review_content`,
which checks that the caller can read the record and is a reviewer, changes
the status, appends to the append-only `review_decisions` history and writes an
audit event. Application users have no `UPDATE` on content tables. A lesson
review is tied to the lesson version, and it does not verify the lesson's
citations, which keep their own state (ADR 0007).

### Authoring concepts and links

Curators (the PI, or members designated with `can_curate`) create, edit and
delete concepts and create and delete links, through five SQL functions that
are the only write paths. An edit increments `entities.version`, stores an
immutable snapshot in `entity_versions`, must name the version it was based on,
and returns the record to draft. A link needs a stated reason, and a `requires`
link that would close a prerequisite loop is refused. A concept cannot be
deleted while a lesson teaches it or while it is reviewed (ADR 0009).

### Authoring lessons

Curators create lessons and publish new versions through
`app.create_lesson` and `app.publish_lesson_version`. Versions are immutable:
an edit publishes version n+1, which starts as a draft with unchecked
citations while earlier versions, their reviews and their citation checks stay
in the history. The database validates the body and stores only its known
fields. A lesson keeps its concept and identifier for life. `app.delete_lesson`
refuses reviewed lessons and lessons that are steps of a learning path
(ADR 0010).

### Citation checks

Whether a citation was compared with its source is not part of the lesson. A
reviewer records it per reference through `app.check_reference`: `confirmed`,
`problem` (with a required description) or `withdrawn`. Rows are appended to
`reference_checks`; the latest row is the state, exposed by the view
`reference_check_state`. Everyone who can read the lesson sees the state of its
citations. Checks are tied to the lesson version and are independent of the
lesson's review (ADR 0008).

### Learning progress

`lesson_progress` belongs to the learner. Policies allow only
`user_id = auth.uid()`, so no role, including PI and owner, can read another
person's progress, and the app has no screen that aggregates it. This is a
deliberate product decision (see `docs/policies/privacy-and-fair-use.md`).

## 5. Web application

- **Shell.** 224px sidebar with the nine modules, top bar with workspace
  switcher, search, theme toggle, notifications and account menu. Below 1024px
  the sidebar collapses behind a button.
- **Functional modules.** Home and Learn. The other seven are listed as
  *Planned* and open a page that says what is planned and that nothing works yet.
- **Learn.** Learning path, concept map (Cytoscape.js) with a deterministic
  left-to-right prerequisite layout, an equivalent table view for keyboard and
  screen reader use, filters, a detail panel, lesson pages with five sections,
  and two interactive widgets (Plotly).
- **Review.** A review queue for reviewers (`/learn/review`), a review panel
  and history on each lesson, and the reviewer and time shown wherever a
  record's status appears. Times are printed in UTC and labelled as such.
- **Authoring.** Curators add a concept from Learn and edit it, its links and
  its history on the concept's own page (`/learn/concepts/{id}`).
- **Settings.** The member list of the workspace and, for the owner, an admin
  or the PI, checkboxes that designate reviewers and curators
  (`app.set_member_rights`, ADR 0012).
- **History.** A read-only catalog of bibliographic records per workspace
  (`publications`, `publication_authors`), works per year counted once per
  work, and a page per record. Synthetic records only (ADR 0014).
- **Learning paths.** Curators create, reorder and delete paths; a path is
  saved as a whole with a version number (ADR 0013).
- **Formulas.** Lesson Markdown typesets `$...$` and `$$...$$` with KaTeX, and
  the lesson form previews each section.
- **Lesson authoring.** A form for a new lesson on a concept's page and an
  edit form on each lesson (`/learn/lessons/{slug}/edit`); the lesson page
  lists its versions.
- **Citations.** Each reference of a lesson shows whether it was confirmed
  against its source, by whom and when, or that a problem was reported.
  Reviewers record this next to the reference.
- **Numerics.** Widget calculations live in `packages/domain`, are unit tested
  and state their assumptions in the UI. The Python examples shown in lessons
  are separate files with their own tests.
- **Theme.** Light, dark, or the system setting; the choice is stored in a
  cookie so the server renders the right theme without a flash.
- **States.** Loading skeletons, an error boundary with retry, empty states that
  say why something is empty, and a 404 that does not reveal whether a record
  exists elsewhere.

## 6. Environments

| Environment | Database | Auth | Data |
|---|---|---|---|
| Local development and CI | PostgreSQL 16 (Docker Compose or local binaries) | Local shim | Synthetic seed only |
| Public demo (*planned*) | To be decided | To be decided | Synthetic only |
| Pilot (*planned*, needs approval) | Private, institution-approved | Supabase Auth or institutional SSO | Real, never in this repository |

The schema is written to run unchanged on Supabase: policies use `auth.uid()`
and the `authenticated` role, and the local shim in `db/bootstrap` is skipped
when the platform already provides an `auth` schema. This portability is a
design constraint and has **not** been tested against a Supabase project yet.

## 7. Planned modules (not built)

History, Projects, Library, Compute, Team, Assistant and Settings are described
in `PROJECT_SPEC.md` and sequenced in `docs/roadmap.md`. Each will add its own
migration, policies and negative tests, following the conventions above.

## 8. Decisions

Architecture decisions are recorded in `docs/adr`. Security assumptions and
known gaps are in `docs/threat-model.md`.
