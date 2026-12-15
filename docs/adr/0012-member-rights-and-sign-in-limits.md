# 0012. Designating reviewers and curators, and limits on failed sign-ins

Status: Accepted
Date: 2026-12-13

## Context

Two gaps were left by earlier slices. Reviewer and curator rights
(`can_review`, `can_curate`, ADR 0007 and 0009) could only be set in the
database. And once the app was shown through a tunnel (ADR 0011), the limit on
failed sign-ins, counted per e-mail address only, let anyone who knew a demo
address lock that account for 15 minutes.

## Decision

### Member rights

1. **`app.set_member_rights` is the only write path** for `can_review` and
   `can_curate`. Membership rows stay read-only for application users.
2. **The owner, an admin or the principal investigator decides.** The PI is
   responsible for the science; the owner and admins administer the workspace.
   A member cannot designate anyone.
3. **Only active full members can be designated.** Guests can hold neither
   right. The PI holds both by role, so the PI's flags cannot be changed.
4. **Designating yourself is allowed and recorded.** An owner who is also a
   scientist may need to review. The audit event carries `self: true`.
5. **A change takes effect at once** and writes one audit event with the
   previous and new values. Asking for what is already the case does nothing.
6. **To a guest or an outsider the member does not exist** (not found, not
   forbidden), because the member list is visible to full members only.
7. **Settings shows the member list** to full members, with controls only for
   those who may decide. Roles and memberships themselves are still set in the
   database.

### Failed sign-ins

8. **Three counters instead of one**, each over 15 minutes: 8 failures for one
   account from one address (the ordinary lockout), 30 failures from one
   address across accounts, and 40 failures for one account across addresses.
   Only the last can lock out the owner of an account, and it exists to bound
   guessing from many addresses.
9. **The client address** is the header named in `ATLAS_CLIENT_ADDRESS_HEADER`
   when set (for example `cf-connecting-ip` behind Cloudflare), otherwise the
   last entry of `X-Forwarded-For`, which one proxy in front makes
   trustworthy.

## Consequences

- A PI can run reviews and curation without database access.
- There is still no screen to read the audit log, so a self-designation is
  recorded but nobody is told.
- With no proxy in front, a client chooses its own `X-Forwarded-For` and can
  avoid the per-address counters; the per-account bound still holds.
- The counters live in one process, as before.

## Alternatives considered

- **Only the PI designates**: simpler, but a workspace whose PI is away could
  not adjust who reviews.
- **Forbid self-designation**: safer on paper, but it blocks small groups where
  the owner is the second scientist. Recording it is the smaller restriction.
- **Lock the account after N failures from anywhere (the old rule)**: easy to
  reason about, and a denial of service on any known address.
