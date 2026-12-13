# 0009. Authoring concepts and links through controlled functions

Status: Accepted
Date: 2026-12-12

## Context

Until now concepts and links came only from the seed. The phase 1 exit gate
asks for real create, read, update and delete, and a research group must be
able to grow and correct its own concept map. ADR 0004 keeps content tables
read-only for application users, and ADRs 0007 and 0008 established the
pattern of one checked write path per kind of change.

## Decision

1. **Five functions are the only write paths**: `app.create_concept`,
   `app.update_concept`, `app.delete_concept`, `app.create_link` and
   `app.delete_link`. They are `SECURITY DEFINER`, verify readability and the
   curator right explicitly, validate every field, and write an audit event.
   Application users still have no direct write privilege on content tables.
2. **Curating is its own right.** `workspace_memberships.can_curate`
   designates a curator; the PI curates by role; guests never. It is separate
   from `can_review`, so a workspace can have one person write and another
   review. Nothing forces that separation yet.
3. **An edit is a new version.** `entities.version` increases with every edit
   and `entity_versions` keeps an immutable snapshot of each version with
   editor, time and an optional note. Version 1 is recorded by a trigger for
   every entity, seeded ones included.
4. **Optimistic concurrency.** An edit names the version it was based on; if
   the record has moved on, the edit is refused with a conflict.
5. **An edit returns the record to draft.** What was reviewed is not what is
   now stored, so the review no longer applies. Saving without changes is not
   an edit.
6. **Identifiers are generated** from the title when a concept is created and
   never change afterwards, so links to the concept stay valid.
7. **Links need a reason.** A link cannot be created without a rationale, and
   only `requires`, `uses` and `related_to` can be created here. A `requires`
   link that would close a prerequisite loop is refused.
8. **Links are created and deleted, not edited.** A wrong link is removed and
   a correct one added; both events are audited.
9. **Deleting a concept is limited.** It is refused while a lesson teaches the
   concept or while the concept is reviewed. Deleting removes its links and
   version history; the audit event keeps a snapshot of what was removed.
10. **Records created in a demo workspace are demo data** (`is_demo`), so they
    are never mistaken for real content.
11. **Only map content is covered**: concepts, methods, software and
    materials shared with the workspace or with guests. Project-restricted and
    personal records, and lessons, need their own authoring rules.

## Consequences

- The concept map can be maintained by the group without touching the seed.
- A PI can now both write and review a concept; the review history marks
  self-review (ADR 0007). A two-person rule remains a later workspace policy.
- Editing a concept that a reviewed lesson teaches does not reopen the lesson.
  The lesson's text did not change; only its topic's summary did.
- Deleted concepts are gone from the tables. Their trace is the audit event,
  which has no viewer yet.
- Designating curators has no screen; it is a database update until Settings
  exists.
- Database messages for invalid input and conflicts are written for people and
  passed to the client; they are authored in the migration, never derived from
  user data.

## Alternatives considered

- **Row-level `INSERT`/`UPDATE` policies on the content tables**: fewer
  functions, but validation, version history, review reset, loop detection and
  auditing would be spread over policies and triggers.
- **Soft delete**: keeps everything recoverable, at the cost of a hidden state
  in every query. Revisit when retention rules are defined (phase 3).
- **Editing links in place**: a link is small; delete and create keeps the
  history unambiguous.
- **Letting reviewers author**: simpler, but it merges two responsibilities
  that some groups will want to keep apart.
