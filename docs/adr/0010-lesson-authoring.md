# 0010. Lesson authoring as immutable versions

Status: Accepted
Date: 2026-12-12

## Context

Lessons came only from files in the repository (ADR 0005). A group must be
able to write and correct its own lessons. A lesson has a review that applies
to one version (ADR 0007) and citation checks that belong to one version
(ADR 0008), so editing cannot be an in-place update.

## Decision

1. **Three functions are the only write paths**: `app.create_lesson`,
   `app.publish_lesson_version` and `app.delete_lesson`, with the same shape
   as ADR 0009: `SECURITY DEFINER`, explicit readability and curator checks,
   validation in the database, an audit event.
2. **Editing publishes the next version.** `lesson_versions` stays immutable.
   Any change, to the text or to the lesson's title, level, time, interactive
   example, sharing or license, creates version n+1 with an optional note.
   Publishing without a change creates nothing.
3. **A new version starts as a draft with unchecked citations**, even if the
   previous one was reviewed and every citation confirmed. Earlier versions,
   their review decisions and their citation checks stay in the history.
4. **Optimistic concurrency.** A version names the one it was based on; a
   stale base is refused.
5. **The database validates and rebuilds the body.** Only the known fields are
   stored (objectives, assumptions, four sections, references with id,
   citation, DOI and link). Anything else in the request is dropped, so a
   citation cannot arrive marked as checked.
6. **A lesson belongs to one concept for life**, and its identifier never
   changes, so links and bookmarks stay valid.
7. **A lesson shared with guests needs a concept shared with guests**;
   otherwise guests could not open it.
8. **Interactive examples are chosen from the registered ones.** A lesson
   refers to a widget by key; it cannot carry code that runs in the browser.
9. **Deleting is limited**: refused for a reviewed lesson and for a lesson
   that is a step of a learning path. It removes all versions, citation checks
   and learners' progress on it; the audit event keeps a summary.
10. **Learners' progress is kept across versions** with the version it was
    recorded on, and the lesson page says when the lesson has changed since.
11. **The author states the license** of the text. The software cannot verify
    that the author has the right to publish it; the form says so.

## Consequences

- Lessons no longer depend on the repository; the Markdown files remain the
  source of the demo seed only.
- Confirmed citations are not carried over to a new version, even when their
  text did not change. This is the safe default and costs reviewers repeated
  work; carrying checks over for unchanged citations is a possible refinement.
- Reference ids are suggested from the citation and kept when a lesson is
  edited, so the history of a citation can be followed across versions.
- There is no Markdown preview and no draft that is saved without publishing;
  a long edit is lost if the page is closed.
- Old versions can be listed but not opened or compared in the app yet.
- A small typo fix resets the review. Groups that find this too strict will
  need a "minor edit" rule, which is a policy decision, not a default.

## Alternatives considered

- **Editable drafts separate from published versions**: the right model once
  several people co-write, but a second state machine. Deferred.
- **Keep the review when only metadata changes**: fewer resets, but "reviewed"
  would no longer mean "this exact lesson was reviewed".
- **MDX or embedded scripts for interactivity**: rejected in ADR 0005 for the
  same reason as here: content must not be executable.
