# 0008. Citation checks as their own append-only record

Status: Accepted
Date: 2026-12-12
Supersedes: the `verification` field of lesson references in ADR 0005

## Context

Every reference of a lesson should say whether someone has compared it with
its source. ADR 0005 put a `verification` field inside the lesson body, but a
lesson version is immutable, so that field could never change after publishing,
and a lesson could have declared its own citations as verified. ADR 0007 added
lesson reviews and deliberately left citations out: reading a lesson critically
and looking up each source are different jobs.

## Decision

1. **The lesson body no longer says whether a citation was checked.** The
   `verification` field is removed from the schema; stored bodies that still
   contain it are read without it.
2. **A check is a row in `reference_checks`**, keyed by lesson, lesson version
   and the reference's id, with outcome, note, checker and time. The table is
   append-only.
3. **Three outcomes.** `confirmed` (the citation matches the source), `problem`
   (something is wrong; a description is required) and `withdrawn` (the last
   check no longer stands). The state of a citation is its latest row; no row,
   or a withdrawn one, means unchecked. The view `reference_check_state`
   exposes exactly that, under the caller's own row-level security.
4. **One write path.** `app.check_reference(lesson, reference, outcome, note)`
   verifies that the caller can read the lesson, that the reference exists in
   the lesson's current version and that the caller is a reviewer (same rule as
   ADR 0007), refuses an outcome that would not change the state, appends the
   row and writes an audit event.
5. **Everyone who can read the lesson can read the state of its citations**,
   including a reported problem and its description: a reader needs to know
   that a citation is doubtful. The checker's name follows the member-directory
   rule, so guests see the state and the time only.
6. **Citation checks and lesson review stay independent.** Confirming every
   citation does not review the lesson, and a lesson can be marked as reviewed
   with unchecked or problematic citations; the review form states the counts.
7. **A check belongs to a lesson version.** When authoring publishes a new
   version, its citations start unchecked. Carrying checks over for citations
   whose text did not change is a possible refinement, to be decided with
   authoring.
8. **The seed never inserts a check.** Only a reviewer can record one.

## Consequences

- The app can no longer display a citation as checked unless a reviewer
  recorded it, and the record says who and when.
- A reported problem is visible immediately even though the lesson text cannot
  be edited in the app yet. Correcting the citation needs a new lesson version.
- Counting citation states needs a join with the current lesson versions; at
  the present scale this is negligible.
- `confirmed` means "a reviewer says the citation matches its source". The
  software cannot verify that claim; the history makes it attributable.
- Demo accounts can confirm citations. That is a demonstration of the workflow,
  not evidence that the citations are correct, and the demo banner says so.

## Alternatives considered

- **Keep the field in the lesson body and publish a new version per check**:
  mixes authorship with review and multiplies versions.
- **A mutable `verified` column per reference**: loses who changed what and
  when, and would need its own protection against edits.
- **Block lesson approval until every citation is confirmed**: a rule some
  groups may want; left as a later workspace policy because it would make any
  lesson with an unobtainable source unreviewable.
- **Automatic checks against DOI metadata**: useful to pre-fill and to flag
  mismatches (planned with the History pipeline), but a metadata match does not
  show that the source supports the statement it is cited for.
