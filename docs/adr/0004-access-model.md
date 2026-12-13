# 0004. Access levels, roles and owner-only learning progress

Status: Accepted
Date: 2026-12-12

## Context

The specification lists workspace roles (owner/admin, PI, member, guest),
project roles (lead, editor, reviewer, viewer) and access levels
(public-approved, workspace, project-restricted, personal draft, explicitly
shared collaborator). It also states that a PI does not automatically see
restricted projects or personal drafts, that admin authority does not grant
access to scientific content, and that the product must not enable
surveillance.

## Decision

1. **Four access levels on content**: `personal`, `project`, `workspace`,
   `guest_shared`. One function, `app.can_read`, implements them for every
   content table.
2. **Guests see only `guest_shared` records.** "Explicitly shared collaborator"
   is modelled as guest membership plus `guest_shared` content. Per-person
   sharing is deferred until a concrete need appears.
3. **Workspace role never opens a restricted project or a personal draft.**
   This holds for PI, owner and admin. There is no break-glass path.
4. **Public is not an access level.** Publishing will be a reviewed action that
   produces a sanitized copy.
5. **Learning progress is readable only by the learner.** No role-based
   exception exists in the policies.
6. **Hidden equals absent.** Lists omit what the caller cannot read and direct
   lookups answer "not found".
7. **Edges inherit the restrictions of their endpoints.**
8. **Content is read-only for application users in this release.** Write
   policies arrive together with the review workflow.
9. **Cross-workspace references are prevented by composite foreign keys**, not
   only by policy.

## Consequences

- The rules are few enough to test exhaustively; `tests/db` covers each.
- A PI cannot use the tool to monitor training. If a group wants mentors to see
  progress, it needs a visible, per-learner opt-in and a new decision record.
- Without a break-glass path, recovering an orphaned restricted project
  requires a database administrator. That is acceptable now and must be
  designed properly (explicit, audited) before a pilot.
- "Owner" and "admin" are both operational roles with identical read rights in
  this release; their difference will be defined with the Settings module.

## Alternatives considered

- **PI sees everything in the workspace**: simpler, and contradicts the
  specification.
- **Per-record access lists from the start**: flexible, but harder to reason
  about and to test; not needed for Learn.
- **Aggregate progress for PIs**: with small groups an aggregate identifies
  individuals.
