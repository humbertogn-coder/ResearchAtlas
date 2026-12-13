# Privacy and fair use

ResearchAtlas is meant to help a research group teach, remember and coordinate.
It is not a tool for monitoring people. This page states the commitments the
software is built around. It is a template: a deploying institution must adapt
it and have it approved.

## What the software does not do, in any phase

- No tracking of presence, time online, keystrokes, browsing or messages.
- No sentiment analysis and no inferred productivity.
- No scores, rankings or leaderboards of people.
- No automated academic or employment judgment.
- No inference of employment periods, group membership or individual
  contribution from publication coauthorship.

## What applies today

- **Learning progress is private.** A learner's lesson status is readable only
  by that learner. PIs, owners and admins cannot see it, individually or in
  aggregate, and the app has no report built on it. If a group later wants
  mentors to see progress, that must be a visible, per-learner opt-in.
- **Members can see what is shared.** The home page states, for the current
  role, what that role can and cannot see.
- **Minimal logging.** The audit log records sign-in successes and failures.
  Failed attempts are stored without the email address. Lesson views and
  progress changes are not logged.
- **No analytics or telemetry** is sent anywhere by the application. (Next.js
  itself collects anonymous build telemetry unless disabled with
  `NEXT_TELEMETRY_DISABLED=1`.)

## Before a pilot with real people

A pilot needs, at minimum: approval of the PI and the institution; a retention
and deletion policy; a way for members to export and correct their own data; a
named contact for privacy questions; and confirmation of whether evaluating the
tool with participants counts as human-subjects research. None of this is
assumed by the software.
