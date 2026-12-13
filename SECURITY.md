# Security policy

ResearchAtlas is in early development. It has not had an independent security
review and must not be used with real research data yet.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private
vulnerability reporting for this repository (Security tab, "Report a
vulnerability"). Include what you observed, how to reproduce it and which
commit you tested. You can expect an acknowledgement within a week.

## What must never be committed

- Secrets: passwords, API keys, tokens, SSH keys, session secrets, `.env` files.
- Real data: student or personnel records, unpublished results, licensed PDFs
  or full texts, simulation outputs, cluster hostnames or account names.

The repository contains code and synthetic demo data only. CI runs a secret
scan on every push, and `.gitignore` blocks common research data formats as a
safety net. If something sensitive is committed, treat it as disclosed: rotate
the secret and tell the maintainer, because removing it from history is not
enough.

## Security model in brief

- Default deny. PostgreSQL row-level security is the enforcement point; the web
  app connects with a role that has no privileges until it switches to
  `authenticated` inside a transaction.
- Every workspace-scoped row carries `workspace_id`; composite foreign keys make
  cross-workspace references impossible.
- Authorization is verified by negative tests at the database, API and browser
  level (`tests/`).

Details, known gaps and planned work are in `docs/threat-model.md`.
