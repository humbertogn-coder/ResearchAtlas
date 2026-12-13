# Contributing

ResearchAtlas is at the stage of its first vertical slice. The maintainer
reviews each slice before the next one starts, so please open an issue to
discuss a change before writing it.

## Ground rules

- **English** for code, comments, documentation, UI text, tests and commits.
- **No real data and no secrets** in the repository, in tests, in fixtures or
  in screenshots. Demo data is synthetic and marked `is_demo`.
- **Do not fabricate**: no invented citations, results, authorship or review
  status. Unknown is a valid value.
- **Small vertical slices.** A change includes its migration, its
  authorization policy, its tests and its documentation.
- **Honest UI.** A module that is not built says so. A mock is labelled a mock.

## Development workflow

1. Set up the project as described in the README.
2. Create a branch from `main`.
3. Make the change. If it touches data: add a new file in `db/migrations`
   (never edit an applied one), enable row-level security on every new table,
   add policies, and add negative tests in `tests/db`.
4. Run `npm run check`, then the API and end-to-end tests (README, "Tests").
5. Record any decision with lasting consequences as an ADR in `docs/adr`.
6. Open a pull request that says what changed, how it was verified and what
   was not verified.

## Authorization checklist for every new table or endpoint

- [ ] `workspace_id` present; `project_id` when project-scoped.
- [ ] Parent exposes `unique (id, workspace_id)`; children reference the pair.
- [ ] Row-level security enabled; policies written; grants explicit.
- [ ] Endpoint derives identity and workspace from the session, never from a
      client-supplied id alone.
- [ ] Tests prove that another workspace, a guest and a signed-out caller are
      refused.

## Commit messages

Imperative mood, one logical change per commit, for example
`Add lesson progress API with owner-only row-level security`.

## Credits and independence

ResearchAtlas is an independent project. It is not sponsored or endorsed by any
university or research group. Do not add a person or an institution as author,
sponsor or approver without their written consent.
