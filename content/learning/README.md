# Learning content

The demo workspace follows the pilot ontology suggested in `PROJECT_SPEC.md`
(section 5): electronic structure, molecular dynamics, kinetic Monte Carlo,
machine-learned potentials, continuum models, electrochemistry, and battery
topics such as electrolytes, interphases, lithium metal and lithium-sulfur. The
content is general teaching material. It does not describe the work or results
of any research group.

The lessons added in sprints 8 and 9 (solvation shells, SEI growth,
lithium–sulfur capacity, oxygen evolution, electrolyte reduction order, Sand's
time, Marcus electron transfer, vibrational spectra) were chosen and ordered by a private
analysis of which topics recur most in a real group's recent publications (ADR
0015). That analysis and its sources stay outside this repository. The lessons
use no text, data, figures or results from those publications, and cite only
general references.

The lessons added in sprint 10 follow the most recent part of the same
ranking. Each topic has a basic lesson built around an animation and an
intermediate lesson with equations, tested code and an interactive plot (ADR
0016).

Source of the lessons seeded into the demo workspaces.

- `lessons/<slug>.md`: one lesson per file. YAML front matter (title, summary,
  level, minutes, optional widget key, objectives, assumptions, references)
  followed by exactly four sections: `## Concept`, `## Theory`, `## Code`,
  `## Example`.
- `examples/*.py`: the code shown in the lessons, standard library only. A line
  `{{example:<file>.py}}` in a lesson inserts the file, so the code a learner
  reads is the code the tests run.
- `examples/test_*.py`: unit tests of those examples (`npm run test:content`).
  `test_lesson_consistency.py` also checks that the first output block of each
  lesson is exactly what its script prints, and that Spanish files mirror the
  English ones.
- `lessons/<slug>.es.md`: optional Spanish text of a lesson. Same four sections
  (keep the English `## Concept`, `## Theory`, `## Code`, `## Example`
  headings), with `title`, `summary`, `objectives` and `assumptions` in the
  front matter. References, level and time come from the English file.

## Interactive figures

A line of its own reading `{{widget:<key>}}` places an interactive figure in
any section, for example `{{widget:sei-growth}}`. The keys are listed in
`apps/web/src/components/widgets/keys.ts`. Most figures come in two forms: an
animation for basic lessons (`sei-growth`) and a lab with sliders and plots for
intermediate lessons (`sei-growth-lab`). Use the same lines, in the same
places, in the Spanish file.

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

## Formulas

Write formulas in LaTeX between dollar signs: `$E_a$` inside a sentence, and

```
$$
k = A \exp\left(-\frac{E_a}{k_B T}\right)
$$
```

on lines of their own for a displayed equation. They are typeset with KaTeX,
which also produces MathML for screen readers. Keep units and the meaning of
every symbol in the surrounding text; a formula is not self-explanatory.
