# Permissions

What each role can see and do in the current release. The database enforces
these rules with row-level security; the tests in `tests/db` are the executable
form of this page.

## Workspace roles

| | owner | admin | pi | member | guest |
|---|---|---|---|---|---|
| See the workspace and own membership | yes | yes | yes | yes | yes |
| See the member list and member names | yes | yes | yes | yes | no |
| Read content shared with the workspace | yes | yes | yes | yes | no |
| Read content shared with guests | yes | yes | yes | yes | yes |
| See workspace-visible projects | yes | yes | yes | yes | no |
| See a restricted project | only as project member | only as project member | only as project member | only as project member | only as project member |
| Read someone else's personal draft | no | no | no | no | no |
| Read someone else's learning progress | no | no | no | no | no |
| Read the workspace security log | yes | yes | no | no | no |
| Record own learning progress | yes | yes | yes | yes | on shared lessons |
| Review concepts, links and lessons | if designated | if designated | yes | if designated | never |
| Confirm a citation or report a problem with it | if designated | if designated | yes | if designated | never |
| See the state of a lesson's citations, including reported problems | yes | yes | yes | yes | on shared lessons |
| See who reviewed a record, and the review history | yes | yes | yes | yes | status and time only |
| Create, edit or delete concepts and links | if designated curator | if designated curator | yes | if designated curator | never |
| See the edit history of a concept | yes | yes | yes | yes | no |
| Create a lesson, publish a new version, delete a lesson | if designated curator | if designated curator | yes | if designated curator | never |
| See the list of versions of a lesson | yes | yes | yes | yes | on shared lessons |
| See the member list of the workspace | yes | yes | yes | yes | never |
| Designate reviewers and curators | yes | yes | yes | never | never |
| Read the publication catalog | yes | yes | yes | yes | only records shared with guests |
| Add, correct or review publication records | not in this release | | | | |
| Create, edit or delete learning paths | if designated curator | if designated curator | yes | if designated curator | never |
| Edit memberships and roles | not in this release | | | | |

Notes:

- Owner and admin are operational roles. They do not grant access to restricted
  projects or personal drafts. There is no break-glass mechanism; if one is
  ever added it must be explicit and audited.
- A suspended membership grants nothing, effective on the next request.
- Curating (writing concepts and links, `can_curate`) and reviewing
  (`can_review`) are separate designations. The PI holds both by role.
- Reviewing is a scientific responsibility. The PI reviews by role; anyone else
  needs the per-workspace reviewer designation (`can_review`), given in
  Settings by the owner, an admin or the PI. Designating yourself is allowed
  and recorded in the audit log. A reviewer can only review records they can read, so a restricted
  project's records are reviewed by its own members.
- "Student", "postdoc" and similar are descriptions on a profile, not roles.

## Project roles

`lead`, `editor`, `reviewer`, `viewer` exist in the schema. In this release they
decide who can see a restricted project. What each role may *do* inside a
project is defined with the Projects module (phase 3).

## Access levels

| Level | Who can read |
|---|---|
| `personal` | The creator |
| `project` | Members of the project |
| `workspace` | Owner, admin, PI and members of the workspace |
| `guest_shared` | Everyone with an active membership, including guests |

Public sharing is not an access level. Publishing will be a separate, reviewed
action that creates a sanitized snapshot (not built).

## Across workspaces

Nothing is shared across workspaces. A person who belongs to two workspaces
sees each one separately, with the role they hold in each.
