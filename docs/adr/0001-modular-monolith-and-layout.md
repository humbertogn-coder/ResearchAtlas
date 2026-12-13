# 0001. Modular monolith in an npm workspaces repository

Status: Accepted
Date: 2026-12-12

## Context

`PROJECT_SPEC.md` asks for a modular monolith (Next.js and TypeScript,
PostgreSQL, Python workers later) and proposes a repository layout that
includes `packages/domain`, `packages/ui` and `packages/graph`. The project has
one part-time developer, and the common local environment is Windows with
Anaconda Prompt, where every extra tool is a setup cost.

## Decision

- One repository, one web application (`apps/web`), one database.
- npm workspaces, because npm ships with Node.js and needs no extra install.
- `packages/domain` is created now. It holds what must be shared and must not
  depend on a framework: request schemas, the authorization vocabulary, graph
  helpers and the numerical logic of the widgets.
- `packages/ui` and `packages/graph` are **not** created yet. UI components
  live in `apps/web/src/components` and graph helpers in `packages/domain`
  until a second consumer exists.
- Directories for later modules (`workers/science`, `connectors/hpc`,
  `notebooks`) exist with a README that says they are planned.
- Server-only code lives under `apps/web/src/server` and imports
  `server-only`, so it cannot be bundled into the browser by accident.

## Consequences

- A newcomer installs Node.js and runs `npm ci`; nothing else is needed for
  the JavaScript side.
- Extracting `packages/ui` later is a mechanical move.
- The layout differs from the specification in two directories; this record
  is the justification the specification asks for.

## Alternatives considered

- **pnpm or Turborepo**: faster and stricter, but another tool to install and
  explain. Revisit when build time matters.
- **Creating every package up front**: empty packages add configuration and
  suggest structure that does not exist.
- **Separate services** for API and UI: rejected by the specification for the
  MVP, and not needed.
