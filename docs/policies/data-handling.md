# Data handling for this repository

This repository is public. It contains source code and synthetic demo data.

## Never in the repository

- Records about real students, staff or collaborators.
- Unpublished results, drafts, proposals, reviews.
- Licensed PDFs or other full texts; private bibliographies.
- A real group's publication list, even from public metadata: it identifies
  the group. It belongs in an authorized deployment.
- Simulation inputs or outputs from real projects; cluster hostnames, queue
  names tied to accounts, usernames, paths under real home directories.
- Secrets of any kind.

## Synthetic demo data

- Lives in `db/seed/demo-data.mjs`, `db/seed/demo-publications.mjs` and
  `content/learning`.
- Demo publications are invented: titles, author names and venues are
  fictional, venues say so in their name, and every DOI uses the test prefix
  10.5555 and is shown as text, not as a link. No real publication list was
  consulted to write them.
- Every seeded workspace, profile, project and record has `is_demo = true`, and
  the UI shows a "Synthetic demo data" notice.
- Demo people are invented. Their email addresses use the reserved `.example`
  domain.
- Numbers presented as results of a calculation are either computed by tested
  code in this repository or explicitly labelled synthetic.

## Real pilot data

Belongs in a separate, private, institution-approved deployment with its own
database and storage. The seed and reset commands refuse to run against a
non-local database, and refuse to reset a database that contains a workspace
that is not demo data.

One narrower case is allowed (ADR 0018): a maintainer may load the
bibliographic metadata of published work (title, year, DOI, and optionally
venue and printed author list) into a private workspace of a local database,
with `npm run workspace:add` and `npm run publications:import`. The file they
import stays outside the repository or in an ignored folder such as
`db/papers/`. Only members of that workspace see the records; demo accounts
cannot join it. Full text, unpublished results and records about people still
wait for the pilot deployment.

## References and citations

A citation is shown as "not yet checked" until a reviewer records that they
compared it with the source. The seed never records such a check, so every
citation of the demo lessons starts unchecked. A check recorded by a demo
account demonstrates the workflow; it is not evidence that the citation is
correct.
