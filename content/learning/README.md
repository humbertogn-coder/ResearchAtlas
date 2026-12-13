# Learning content

The demo workspace follows the pilot ontology suggested in `PROJECT_SPEC.md`
(section 5): electronic structure, molecular dynamics, kinetic Monte Carlo,
machine-learned potentials, continuum models, electrochemistry, and battery
topics such as electrolytes, interphases, lithium metal and lithium-sulfur. The
content is general teaching material. It does not describe the work or results
of any research group, and it was written without consulting any group's
publications.

Source of the lessons seeded into the demo workspaces.

- `lessons/<slug>.md`: one lesson per file. YAML front matter (title, summary,
  level, minutes, optional widget key, objectives, assumptions, references)
  followed by exactly four sections: `## Concept`, `## Theory`, `## Code`,
  `## Example`.
- `examples/*.py`: the code shown in the lessons, standard library only. A line
  `{{example:<file>.py}}` in a lesson inserts the file, so the code a learner
  reads is the code the tests run.
- `examples/test_*.py`: unit tests of those examples (`npm run test:content`).

## Status of this content

Everything here was written for the ResearchAtlas demo. It has **not** been
reviewed by a subject expert, and no citation has been compared with its source
by a person. In the app, a reviewer records both things separately: the lesson
review, and a check of each citation. Neither can be declared in these files.
Numbers labelled synthetic are invented to illustrate a procedure.

The license of this content has not been decided (see the root README).

## Writing a lesson

1. Copy an existing lesson and keep the four sections.
2. Quote any front matter list entry that contains `: `.
3. Put runnable code in `examples/` with a test, and include it with the
   placeholder instead of pasting it.
4. State assumptions and units explicitly. Do not invent data without
   labelling it synthetic, and do not cite a source you have not read.
5. Add the lesson to `db/seed/demo-data.mjs` and run `npm run db:reset`.
