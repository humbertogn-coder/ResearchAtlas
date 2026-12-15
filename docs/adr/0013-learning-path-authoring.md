# 0013. Learning paths are saved as a whole

Status: Accepted
Date: 2026-12-13

## Context

Learning paths came from the seed only. A group needs to write its own
onboarding sequences. A path is an ordered list of lessons with a note per
step; its tables are read-only for application users like the rest of the
curated content (ADR 0009).

## Decision

1. **Three functions are the only write paths**: `app.create_learning_path`,
   `app.update_learning_path`, `app.delete_learning_path`, for curators, with
   validation in the database and an audit event each.
2. **A path is saved as a whole**: title, description, sharing and the full
   ordered list of steps. There are no per-step operations, so the order is
   always consistent and two editors cannot interleave changes.
3. **Optimistic concurrency** with a version number on the path.
4. **Steps must be lessons of the same workspace that the editor can read**,
   each at most once, between 1 and 30.
5. **A path shared with guests can only contain lessons shared with guests**,
   so a guest never sees a path with holes.
6. **An editor who cannot see every existing step cannot replace the steps.**
   Otherwise saving would silently drop what they could not see.
7. **Deleting a path keeps its lessons and everyone's progress.**
8. **Paths are not reviewed.** They carry a status column from the first
   schema, always "draft" for now; the lessons inside are what gets reviewed.

## Consequences

- A lesson that is a step of a path still cannot be deleted (ADR 0010); the
  curator now can remove the step first.
- The form reorders with "Move up" and "Move down" buttons, which work with a
  keyboard and a screen reader. There is no drag and drop.
- There is no history of a path's earlier versions in the app; the audit event
  of each update holds the steps before and after.
- Paths cannot be assigned to people yet, and there is no per-path progress
  record beyond the progress on each lesson.

## Alternatives considered

- **Per-step add, move and remove endpoints**: finer audit events, but every
  reorder becomes several requests that can interleave between two editors.
- **Reviewing paths like lessons**: possible later; today it would add a
  queue for something that contains no scientific claims of its own.
