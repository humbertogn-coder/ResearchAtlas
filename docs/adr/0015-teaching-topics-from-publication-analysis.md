# 0015. Teaching topics prioritized from a private publication analysis

Status: Accepted
Date: 2026-12-14

## Context

Sprint 4 chose demo lesson topics from the ontology in `PROJECT_SPEC.md`,
deliberately without consulting any real group's publications (ADR 0009,
assumption 3). The maintainer then supplied a real group's publications
(2014–2026) and asked for the teaching topics to follow its most recent work.
The repository is public and must not contain real publications, extracted
data or a real group's publication list.

## Decision

1. **The analysis stays outside the repository.** Full texts, extraction
   records, relation proposals and topic counts live in `db/papers/`, which is
   ignored by Git (`.gitignore`).
2. **Only the choice and order of topics crosses over.** Topics are ranked by a
   recency-weighted count of the papers that touch them (each paper weighs
   0.5^((2026 − year)/4)). New lessons cover the highest-ranked topics that had
   no lesson.
3. **Lessons stay general teaching material.** No sentence, number, figure,
   result or citation from the analyzed publications appears in a lesson.
   Example data are synthetic and labelled. References are general works.
4. **No group is named** in lessons, seed data or documentation as the source
   of the priorities.

## Consequences

- The demo content now leans toward battery interfaces, electrolytes,
  lithium–sulfur and electrocatalysis, matching where the analyzed work is.
- The ranking can be repeated when new publications are added, without
  touching the repository until a lesson is written.
- Topic labels were assigned by an assistant while reading and are unreviewed;
  the ranking is a guide for curators, not a measurement.

## Alternatives considered

- Citing the group's own papers in lessons: rejected for the public demo,
  because it would tie the demo to a real group before the group agrees.
- Generating lessons directly from paper text: rejected; it risks reproducing
  licensed text and unreviewed claims.
