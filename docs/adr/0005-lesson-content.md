# 0005. Lessons as structured, versioned records sourced from Markdown

Status: Accepted. The `verification` field of references is superseded by ADR 0008.
Date: 2026-12-12

## Context

A lesson has a fixed shape (concept, theory, code, example, references), must
state its assumptions, must be honest about review status, and its code should
be shown exactly as tested. In-app authoring does not exist yet.

## Decision

- A lesson is a row in `lessons` plus immutable rows in `lesson_versions`. The
  version body is JSON with objectives, assumptions, four Markdown sections and
  structured references. The shape is defined once, as a Zod schema in
  `packages/domain`, and checked at seed time, in tests and when a lesson is read.
- For now lessons are authored as Markdown files with YAML front matter in
  `content/learning/lessons` and loaded by the seed.
- Code shown in a lesson is included from `content/learning/examples` by a
  placeholder; those files have unit tests.
- A lesson teaches one primary concept (`lessons.concept_id`). Prerequisites
  come from `requires` edges of that concept, so they are defined once, in the
  graph.
- Each reference carries `verification: unverified | verified`. Seeded
  references are unverified and the UI says so.
- An interactive widget is referenced by key (`widget_key`). Widgets are
  application code, registered in `apps/web`, never content from the database.
- Markdown is rendered without raw HTML. Equations are written in plain text
  and code blocks for now.

## Consequences

- Content is reviewable in pull requests and cannot drift from tested code.
- No executable content enters the database, which keeps the injection surface
  small.
- Equations are less readable than typeset math. KaTeX can be added without
  changing stored content.
- When in-app authoring arrives, new versions are written to the same tables;
  the Markdown files become the seed for demos only.

## Alternatives considered

- **MDX with embedded components**: expressive, but executes content as code
  and ties lessons to the build.
- **One Markdown blob per lesson**: simpler storage, but the fixed sections,
  references and assumptions could not be validated or displayed separately.
- **Jupyter notebooks as lessons**: planned as optional companions; not
  suitable as the primary, permission-scoped record.
