# Architecture decision records

One file per decision with lasting consequences. Numbered in order; a decision
is changed by adding a new record that supersedes the old one, not by editing it.

| # | Decision | Status |
|---|---|---|
| [0001](0001-modular-monolith-and-layout.md) | Modular monolith in an npm workspaces repository | Accepted |
| [0002](0002-sql-migrations.md) | Plain SQL migrations as the single schema source | Accepted |
| [0003](0003-auth-and-rls-context.md) | Supabase-compatible row-level security with a local auth shim | Accepted |
| [0004](0004-access-model.md) | Access levels, roles and owner-only learning progress | Accepted |
| [0005](0005-lesson-content.md) | Lessons as structured, versioned records sourced from Markdown | Accepted; reference verification field superseded by 0008 |
| [0006](0006-dependency-versions.md) | Pinned dependency versions for sprint 1 | Accepted |
| [0007](0007-content-review.md) | Content review through one controlled write path | Accepted |
| [0008](0008-citation-checks.md) | Citation checks as their own append-only record | Accepted |
| [0009](0009-content-authoring.md) | Authoring concepts and links through controlled functions | Accepted |
| [0010](0010-lesson-authoring.md) | Lesson authoring as immutable versions | Accepted |
| [0011](0011-private-demo-tunnel.md) | Private demo through a quick tunnel | Accepted |
| [0012](0012-member-rights-and-sign-in-limits.md) | Designating reviewers and curators, and limits on failed sign-ins | Accepted |
| [0013](0013-learning-path-authoring.md) | Learning paths are saved as a whole | Accepted |
| [0014](0014-publication-catalog.md) | Publication catalog: bibliographic records first, synthetic data only | Accepted |
| [0015](0015-teaching-topics-from-publication-analysis.md) | Teaching topics prioritized from a private publication analysis | Accepted |
| [0016](0016-languages-and-levels.md) | Spanish translations, lesson levels and animated figures | Accepted |
| [0017](0017-local-accounts.md) | Local accounts for a local or private-demo database | Accepted |
| [0018](0018-private-workspace-and-publication-import.md) | Private workspaces and importing publication metadata from a file | Accepted |

## Template

```markdown
# NNNN. Title

Status: Proposed | Accepted | Superseded by NNNN
Date: YYYY-MM-DD

## Context
## Decision
## Consequences
## Alternatives considered
```
