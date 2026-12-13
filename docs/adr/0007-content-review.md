# 0007. Content review through one controlled write path

Status: Accepted
Date: 2026-12-12

## Context

Every concept, link and lesson carries a review status, and the phase 1 exit
gate asks for reviewed nodes. Until now nothing could change that status:
content tables are read-only for application users (ADR 0004). Review is the
first write to curated content, and a wrong "reviewed" flag misleads people, so
the questions are who may set it, how the change is recorded, and how to add a
write path without opening the content tables.

## Decision

1. **One function is the only write path.** `app.review_content(target_type,
   target_id, decision, note)` changes the status, appends a row to
   `review_decisions` and writes an audit event in one transaction. Application
   users still have no `UPDATE` privilege on content tables and no `INSERT` on
   the history.
2. **The function is `SECURITY DEFINER` and repeats the read rule.** Because it
   bypasses row-level security, it checks explicitly that the caller can read
   the record (and, for a link, both endpoints) before anything else. A record
   the caller cannot read is reported as not found, exactly like a missing one.
3. **Reviewers are the PI and members designated per workspace.**
   `workspace_memberships.can_review` designates a member. Owner and admin are
   operational roles and do not review unless designated. Guests can never be
   designated (check constraint).
4. **Two decisions.** `approved` moves `draft` or `proposed` to `reviewed`;
   `reopened` moves `reviewed` back to `draft`. Anything else is refused as a
   conflict. Rejecting proposals arrives with AI-proposed links (phase 5).
5. **A lesson review applies to a version.** `lessons.reviewed_version` and
   `review_decisions.lesson_version` record which one.
6. **The history is append-only.** No role can update a decision; application
   users cannot delete one. Each entry keeps reviewer, time, note and whether
   the reviewer is also the record's author (`self_review`).
7. **Self-review is allowed and visible.** Small groups often have a single
   expert per topic. The history says when author and reviewer are the same
   person; requiring a second person is a workspace policy for later.
8. **Readers see the outcome; members see the history.** Status and review time
   are part of the record. The reviewer's name follows the member-directory
   rule, so guests do not see it. Notes and history are for full members who
   can read the record.
9. **Reviewing a lesson does not verify its citations.** Each reference keeps
   its own "not yet checked" state, and the review form says how many are
   unchecked.

## Consequences

- The set of ways to change a review status has exactly one member, which is
  what the tests assert (`tests/db/review.test.ts`).
- A security-definer function is a place where a mistake bypasses row-level
  security. It is kept small, uses an empty `search_path`, takes the identity
  only from `auth.uid()` and is covered by negative tests for every role.
- Error conditions are signalled with SQLSTATE codes (`P0002`, `42501`,
  `RA409`) that the API maps to 404, 403 and 409.
- Designating reviewers has no screen yet; it is a database update until the
  Settings module exists. The seed designates nobody, so only PIs review in the
  demo.
- On Supabase the function lives in the `app` schema and is called through SQL
  from the server, not exposed through the auto-generated API.
- When in-app authoring publishes a new lesson version, it must reset the
  review status; this record is the place that says so.

## Alternatives considered

- **Column-level `UPDATE` grants with row-level policies and triggers**: keeps
  everything declarative, but spreads one rule over grants, policies and
  triggers on three tables, and makes "also write the history" a trigger side
  effect.
- **Checks in application code with an administrative connection**: rejected;
  the web app never holds privileges beyond the signed-in user (ADR 0003).
- **PI only, no designation**: too rigid for groups where a senior student or
  postdoc curates the training material.
- **Forbid self-review**: would make the seeded demo and single-expert topics
  unreviewable; visibility was preferred over prohibition.
