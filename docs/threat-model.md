# Threat model

Scope: the first three vertical slices (identity, workspaces, Learn, content review, citation checks, authoring of concepts, links and lessons). Written as a
working document: each later module extends it before it is built. This is a
design-level analysis by the project itself, not an independent security review.

## What is protected

| Asset | Why it matters |
|---|---|
| Workspace content (later: unpublished results, project records) | Confidential to a research group; may be contract-restricted |
| Identity of members and their roles | Personal data; membership of a group can itself be sensitive |
| Learning progress | Personal data about a student; misuse enables surveillance |
| Credentials and session secrets | Compromise defeats every other control |
| Integrity of scientific records and their review status | A falsified "reviewed" flag misleads research |

Today the database holds synthetic data only. The controls are built now so
that they exist, and are tested, before real data does.

## Who might cause harm

- An anonymous visitor on the network.
- A member of workspace A trying to read or change workspace B.
- A guest trying to reach material shared only with members.
- A member trying to read a restricted project, a personal draft or another
  person's learning progress. This explicitly includes a PI, owner or admin.
- A malicious page in the user's browser (cross-site request forgery, framing).
- A contributor who commits a secret or real data by mistake.
- Later phases: a crafted PDF or log that carries instructions for an LLM.

## Trust boundaries

1. Browser to web app: everything from the browser is untrusted, including
   cookies, ids and the workspace preference.
2. Web app to database: the app is trusted to present the right identity, and
   nothing more. The database decides what that identity may see.
3. Migrations and seed: run with an administrative role, by a developer or CI,
   never by the web app.

## Controls in place

| Threat | Control | Verified by |
|---|---|---|
| Unauthenticated access | Every page and API route requires a valid signed session | `tests/api` "without a session", `tests/e2e` |
| Forged or altered session | HS256 signature, issuer, audience and expiry checked; `alg: none` rejected | `tests/api` "signing in" |
| Cross-workspace read or write | Row-level security on every table; workspace filter in every query; composite foreign keys | `tests/db` "workspace isolation", "cross-workspace references"; `tests/api`; `tests/e2e` |
| Forged workspace id or cookie | Active workspace is taken from the caller's own memberships | `tests/api` "ignores a forged workspace cookie" |
| Guest over-reach | `guest_shared` access level; guests get no member directory and no projects | `tests/db` "roles inside a workspace" |
| PI or admin over-reach | Restricted projects and personal drafts ignore workspace role; progress is owner-only | `tests/db` |
| Privilege escalation through writes | Content tables are read-only for app users; memberships cannot be written | `tests/db` "content is read-only" |
| Falsified review status | One write path (`app.review_content`) that checks readability and reviewer rights; no direct `UPDATE`; reviewer taken from the session, never from input | `tests/db/review.test.ts`, `tests/api/review.test.ts` |
| Rewriting review history | `review_decisions` is append-only; updates are refused for every role | `tests/db/review.test.ts` |
| A lesson vouching for its own citations | The lesson body cannot carry a "checked" flag; checks exist only as reviewer-written records | `packages/domain` schema tests, `tests/db/reference-checks.test.ts` |
| Falsified or rewritten citation checks | One write path (`app.check_reference`); append-only history; checker taken from the session; the citation must exist in the lesson's current version | `tests/db/reference-checks.test.ts`, `tests/api/reference-checks.test.ts` |
| Unauthorized or malformed content changes | Five checked functions are the only write paths; curator right verified in the database; every field validated there as well as in the API | `tests/db/authoring.test.ts`, `tests/api/authoring.test.ts` |
| Lost updates between two editors | An edit must name the version it was based on | `tests/db/authoring.test.ts` "stale version" |
| A review that outlives an edit | Editing returns the record to draft | `tests/db/authoring.test.ts`, `tests/e2e/authoring.spec.ts` |
| Silent removal of content | Deletion is audited with a snapshot and refused for reviewed or taught concepts | `tests/db/authoring.test.ts` |
| Injecting unreviewed claims into a lesson | The database rebuilds the lesson body from known fields; a new version is always a draft with unchecked citations; widgets are chosen by key, never supplied as code | `tests/db/lesson-authoring.test.ts`, `tests/api/lesson-authoring.test.ts` |
| Markup or script injection through authored lessons | Markdown rendered without raw HTML; links limited to https and sanitized; DOI and link formats validated in the database | `tests/db/lesson-authoring.test.ts`, `packages/domain` schema tests |
| Password guessing and lockout of known accounts | Failed sign-ins counted per account and address (8), per address (30) and per account (40) in 15 minutes; the address comes from a configured proxy header or the last `X-Forwarded-For` entry | `apps/web/src/server/auth/failure-limiter.test.ts`, `tests/api/api.test.ts` |
| Members granting themselves or others content rights | `app.set_member_rights` is the only write path; owner, admin or PI only; guests and outsiders get "not found"; every change, including self-designation, is an audit event | `tests/db/member-rights.test.ts`, `tests/api/members.test.ts`, `tests/e2e/settings.spec.ts` |
| Putting lessons of another workspace, or lessons guests cannot read, into a path | `app.create_learning_path` and `update_learning_path` validate every step against the workspace and the caller's read access; guest-shared paths accept only guest-shared lessons | `tests/db/learning-paths.test.ts`, `tests/api/learning-paths.test.ts` |
| Reading another workspace's publication catalog | Row-level security on `publications` and `publication_authors`; guests see only records shared with guests; composite foreign key keeps versions inside one workspace | `tests/db/publications.test.ts`, `tests/api/publications.test.ts`, `tests/e2e/history.spec.ts` |
| Reading coauthorship as membership or performance | Authors are stored as printed text with no link to members; the relation of a work to the group is recorded by a person and defaults to "not verified"; pages say what counts do not mean | Schema in `0009_publications.sql`; wording checked in `tests/e2e/history.spec.ts` |
| Formulas as an injection path | KaTeX with `trust: false`, bounded macro expansion and size; parse errors shown as text; raw HTML still not rendered | `tests/e2e/math.spec.ts` |
| Exposure when the app is shown through a tunnel | Server bound to `127.0.0.1`; database not reachable through the tunnel; demo password generated locally and never in the repository; sign-in page hides the demo accounts in production; cookies Secure behind https | `tests/api/api.test.ts` (Secure cookie), manual request checks; one manual run through a real quick tunnel, no automated test with `cloudflared` |
| Reviewing unreadable records | The function reports them as not found, including to a PI | `tests/db/review.test.ts` |
| Forgotten authorization in code | Login role has no privileges until it switches role; no policy means no rows | `tests/db` "default deny" |
| Credential exposure | Password hashes (scrypt) readable only by a dedicated role used by sign-in | `tests/db` "default deny" |
| Real publication records reached through demo accounts | Real records are imported only into a private workspace (ADR 0018); demo workspaces are refused; demo accounts cannot own or join a private workspace through the commands; row-level security per workspace | `tests/db/publication-import.test.ts` |
| Account enumeration and guessing | Same answer and same work for unknown account and wrong password; failures limited per account | `tests/api` |
| Cross-site request forgery | SameSite=Lax cookie; state-changing requests must carry a matching Origin | `tests/api` "cross-site request forgery" |
| Clickjacking, MIME sniffing | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` | `tests/api` "response headers" |
| SQL injection | Parameterized queries only; ids validated as UUIDs; search input escaped | `tests/api` "treats search input as text" |
| Markup injection through lesson content | Markdown rendered without raw HTML; link URLs sanitized; references limited to https | `packages/domain` schema tests |
| Stored content of the wrong shape | Lesson bodies validated on read and at seed time | `tests/db` "seeded demo data" |
| Secrets in the repository | `.env` ignored; secrets generated per machine; secret scan in CI | CI job (not yet run) |
| Real data in the repository | Seed is synthetic and flagged; seed and reset refuse non-local or non-demo databases | `tests/db` "seeded demo data" |
| Information leaks in errors | Uniform error bodies; internal messages only in server logs | `tests/api` |

## Known gaps (accepted for this slice, to be closed before a pilot)

| Gap | Consequence | Plan |
|---|---|---|
| Sessions are stateless | A session stays valid until it expires (at most 8 hours) after sign-out elsewhere or account disabling. Membership changes do take effect immediately, because they are checked in the database on every request | Server-side sessions or a managed auth provider (ADR 0003) |
| Local auth shim | No password reset, no MFA, no SSO, no lockout notification. Local accounts (`npm run user:add`, ADR 0017) can only be added from a shell on the database's machine and cannot be disabled except in SQL. Suitable for development and a private demo only | Supabase Auth or institutional SSO for any deployment with real users |
| Rate limiting is in memory | Not shared between instances; cleared on restart; keyed by account only, so it does not stop one client from trying many accounts | Shared store and per-client limits |
| No Content-Security-Policy | Less defense in depth against script injection | Nonce-based CSP once the widget and chart libraries are checked against it |
| No HSTS or TLS configuration | Deployment concern; local development is plain HTTP on loopback | Deployment template in phase 6 |
| Audit log has no viewer | Sign-in and review events are recorded, but owners and admins have no screen to read them | Settings module (phase 3) |
| A shared demo has one password for all demo accounts and no allow-list | Anyone holding it can act as any demo person; demo account e-mails are public | Cloudflare Access on a named tunnel once a domain exists |
| Authors may paste text they have no right to publish | The form asks for the license and says so; nothing is verified | Workspace policy and review; out of scope for software |
| Unsaved lesson edits are lost | There is no draft autosave | Editable drafts (later in phase 1) |
| Deleted concepts and lessons are not recoverable in the app | Only the audit event keeps what was removed | Retention rules and soft delete (phase 3) |
| Self-review is possible | A reviewer can approve their own record or confirm their own citation; the history marks it | Optional two-person rule as workspace policy |
| "Confirmed" is a human claim | The software records that a reviewer says a citation matches its source; it cannot verify it | Attribution in the history now; metadata cross-checks with the History pipeline (phase 2) |
| Security-definer helper functions | A mistake in one would bypass row-level security | Kept few and small; each only answers a question about the caller; covered by tests |
| Table owner bypasses row-level security | Migrations and seed see everything | Admin credentials are never given to the web app; tests assert no app role owns a table |
| GitHub Actions pinned by tag, not commit | A compromised action tag could run in CI | Pin by commit SHA before the repository has secrets |
| No backup or restore procedure | Not relevant to synthetic data | Required before a pilot (phase 6) |
| No independent review | Design errors may be undetected | Seek an institutional security review before real data |

## Not applicable yet, but decided

- **File storage**: private objects, short-lived signed links, permission check
  at issue time (phase 3).
- **HPC**: read-only, site-approved, no credentials stored, no shell (phase 4).
- **AI**: optional; retrieval filtered by the caller's permissions before and
  after; external text treated as data; no automatic writes (phase 5).
- **Surveillance**: no presence, keystroke, sentiment or productivity tracking,
  and no ranking of people, in any phase.
