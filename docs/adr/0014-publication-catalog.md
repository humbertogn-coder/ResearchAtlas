# 0014. Publication catalog: bibliographic records first, synthetic data only

Status: Accepted
Date: 2026-12-13

## Context

Phase 2 (History) describes what a group has published. The full pipeline in
`PROJECT_SPEC.md` section 5 identifies a researcher, retrieves metadata from
open sources, deduplicates, resolves lawful full text, extracts claims and
evaluates all of it. None of that may use a real corpus before the maintainer
and the group authorize it, and nothing real may enter the public repository.

## Decision

1. **The first slice is a read-only catalog of bibliographic records**:
   title, kind, date, venue, DOI, authors as printed. No full text, no
   abstracts, no extracted claims.
2. **Records are per workspace.** The same DOI may be catalogued by two
   workspaces. A shared public bibliographic layer (the spec allows one) is
   deferred until there is a second real workspace to share with.
3. **Authors are text, not people.** An author row has a name and the
   affiliation printed on the publication. It has no link to profiles or
   memberships, so coauthorship cannot be read as membership, role or effort.
4. **A preprint and its published version are two records of one work.** The
   earlier version points to the published record (`version_of`), one level
   deep, inside one workspace. Statistics count the work once.
5. **How a work relates to the group is recorded by a person**: led by the
   group, collaboration, earlier affiliation, or not verified (the default).
   It is never inferred from the author list.
6. **A date carries its precision** (year, month or day) and is shown no more
   precisely than that.
7. **A DOI is stored normalized** (lower case, no resolver prefix) and is
   unique per workspace.
8. **Every record names its source.** The only source in this slice is the
   synthetic seed. Synthetic records use fictional venues and the DOI prefix
   10.5555, and their DOI is shown as text, not as a link.
9. **Counts come with what they cover**: records, works, records with a DOI,
   and unverified relations. Years without works are shown as zero. The page
   says the catalog is not known to be complete and that counts say nothing
   about quality.
10. **Guests see no publications** unless a record is shared with guests.
11. **Duplicate detection is pure code** (`findDuplicateCandidates` in
    `packages/domain`), tested on fixtures. It proposes pairs; it merges
    nothing. No screen uses it yet.

## Consequences

- History works end to end on invented data, with tenant isolation tested at
  the database, the API and in the browser.
- Application users cannot add, correct or review records yet. `review_status`
  exists and is always "draft".
- There is no import, no source snapshot table and no ingestion run record
  yet; those come with the importer, which needs authorization to be run on
  real data and can be built and tested on fixtures first.
- The catalog page loads at most 200 records; the API pages.

## Alternatives considered

- **Start with the importer**: it is the larger risk, but it has nothing to
  show without a catalog, and its first real run needs approvals that do not
  exist yet.
- **Link authors to workspace members now**: convenient for "my publications",
  and exactly the inference the specification forbids without confirmation by
  the people concerned.
- **A global publications table**: avoids duplicates across workspaces, but
  makes every curation decision (relation to the group, versions) a
  cross-tenant question.
