# 0006. Pinned dependency versions for sprint 1

Status: Accepted
Date: 2026-12-12

## Context

The specification asks to pin stable, compatible versions after checking
official documentation, and to keep lockfiles. Versions below were the latest
stable releases on the npm registry on 2026-12-12 unless a compatibility
constraint is noted. They were verified by installing them together, building,
and running the full test suite, and by reading the documentation that ships
inside the `next` package. The session had no general web access, so release
notes on project websites were **not** reviewed; do that at the next upgrade.

## Decision

Exact versions are pinned in `package.json` files and in `package-lock.json`.

| Dependency | Version | Note |
|---|---|---|
| Node.js | 22 (tested on 22.23) | `.node-version`; `engines` requires 22 or newer |
| PostgreSQL | 16 (tested on 16.15) | Docker image `postgres:16` follows minor releases |
| next | 16.5.1 | App Router, Turbopack build |
| react, react-dom | 19.3.1 | |
| typescript | 6.0.3 | Not 7.x: `typescript-eslint` 8.75 supports TypeScript below 6.1 |
| eslint | 9.39.5 | Not 10.x: some plugins bundled by `eslint-config-next` do not declare ESLint 10 support yet |
| eslint-config-next | 16.5.1 | |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | |
| zod | 4.6.7 | |
| pg | 8.23.1 | |
| jose | 6.3.1 | Session token signing and verification |
| cytoscape | 3.35.1 | Concept map |
| plotly.js-basic-dist-min | 4.3.1 | Widget charts; loaded on demand |
| react-markdown, remark-gfm | 10.1.0, 4.0.1 | Lesson rendering |
| @fontsource/ibm-plex-* | 5.3.x | Self-hosted fonts; no request to a font CDN |
| vitest | 5.1.2 | Unit, database and API tests |
| @playwright/test | 1.66.0 | End-to-end tests |
| @axe-core/playwright | see lockfile | Automated accessibility checks |
| yaml, dotenv | see lockfile | Seed front matter, `.env` loading |

`npm audit` reported no known vulnerabilities at install time.

## Consequences

- Builds are reproducible with `npm ci`.
- Upgrades are deliberate: change the version, run `npm run check` plus the API
  and end-to-end tests, and update this table.
- TypeScript and ESLint are one major version behind the latest on purpose;
  revisit when `typescript-eslint` and the Next.js lint plugins support them.

## Alternatives considered

- **Version ranges**: smaller diffs on upgrade, but a fresh install could
  differ from what was tested.
- **Latest of everything**: TypeScript 7 and ESLint 10 fail the peer
  requirements of the lint toolchain today.
