# 0016. Spanish translations, lesson levels and animated figures

Status: Accepted
Date: 2026-12-16

## Context

The maintainer asked for the learning topics of the most recent work
(2024–2026) to be taught at two levels: a basic one, mostly conceptual, with
many animations, and a more advanced one that is also visual. The interface
and the lessons were to be offered in English and Spanish. The topics again
come from the private publication analysis (ADR 0015).

Lessons already had a `level` (introductory, intermediate, advanced) and one
optional interactive example per lesson (`lessons.widget_key`). All content
was English only.

## Decision

1. **English stays the source language; Spanish is a translation stored next
   to it.**
   - A lesson version body may carry `translations.es` with the title,
     summary, objectives, assumptions and the four sections. References are
     shared. The translation records `based_on_version`, the English version it
     translates. `app.validate_lesson_body` validates and normalizes it like the
     English text (migration 0010).
   - Publishing a new English version without a translation carries the
     previous translation forward unchanged. The app then shows a note that the
     Spanish text describes an earlier version, instead of dropping it or
     pretending it is current.
   - Concepts and learning paths get a `translations` column (`{"es": {...}}`)
     with a check constraint. Path step notes are keyed by lesson slug, so they
     survive when a curator reorders a path.
   - In the content folder, a translation is `lessons/<slug>.es.md`, with the
     same four sections. A Python test keeps both files in step: same example
     placeholders, same figures, same output blocks.
2. **The reader chooses the language** with a switch in the header. The
   choice is a cookie (`ra_lang`) read on the server; `<html lang>` follows it.
   Untranslated text falls back to English and is marked "Solo en inglés".
3. **The basic level is shown as "Basic"** (stored value `introductory`). The
   Learn page filters by level. Consecutive steps of a path that teach the same
   concept are shown as one topic, with one entry per level.
4. **Figures can be placed anywhere in a lesson** with a line
   `{{widget:key}}`. Each figure has a *concept* form (an animation, for basic
   lessons) and a *lab* form (sliders and plots, for intermediate lessons). The
   keys are listed in `apps/web/src/components/widgets/keys.ts`; a unit test
   checks every key used in the content.
5. **Figures are plain SVG and React**, with no new dependency. Animations
   start paused when the reader prefers reduced motion, stop when off screen,
   carry a text description, and label colors in words.

## Consequences

- 12 new lessons (10 basic, 2 intermediate) and Spanish text for 21 lessons,
  all concepts and all paths of the demo workspace.
- Curator and reviewer screens (authoring forms, review queue, settings,
  history) stay English in this release. The lesson form does not edit the
  Spanish text yet; an edit keeps the existing translation and marks it as
  written for the earlier version.
- Search remains English only.
- The level of `lithium-sulfur-capacity` moved from introductory to
  intermediate, now that a basic lesson on the same topic exists.

## Alternatives considered

- One lesson per language: rejected; reviews, citation checks and progress
  would split between two records of the same content.
- An i18n framework with locale-prefixed routes: more machinery than one
  extra language needs now; the cookie can be replaced by routes later without
  changing the stored data.
- A chart or animation library: the figures need only lines, circles and
  text, which SVG gives directly, and every dependency is a maintenance cost
  (ADR 0006).
