# API v1

Base path `/api/v1`. JSON in, JSON out. Authentication is the session cookie
set by `POST /auth/login`. Request shapes are defined with Zod in
`packages/domain/src/api.ts`; the same schemas validate requests on the server.
An OpenAPI document is not generated yet.

## Rules for every endpoint

- **Identity and workspace come from the session.** The active workspace is one
  the caller belongs to; a workspace id sent by the client is never trusted.
- **Errors** have one shape:
  `{ "error": { "code": "...", "message": "...", "details"?: [...] } }`
  with codes `bad_request` (400), `unauthenticated` (401), `forbidden` (403),
  `not_found` (404), `conflict` (409), `rate_limited` (429), `internal_error` (500).
- **Hidden means not found.** A record the caller may not see answers 404.
- **State-changing requests** (`POST`, `PUT`) must send an `Origin` header that
  matches the deployment. Browsers do this automatically.
- Responses are sent with `Cache-Control: no-store`.
- Lists are bounded (lessons 200, projects 200, search 50, graph 60 nodes).
  Cursor pagination will be added with the first list that can exceed its bound.

## Endpoints

| Method and path | Purpose | Notes |
|---|---|---|
| `GET /health` | Liveness | No authentication; reveals nothing else |
| `POST /auth/login` | Sign in | Body `{ email, password }`. Sets the session cookie. 401 for any wrong credential, 429 after 8 failures in 15 minutes for one account from one address, 30 from one address, or 40 for one account |
| `POST /auth/logout` | Sign out | Clears the session and workspace cookies |
| `GET /me` | Current user and active workspace | |
| `GET /workspaces` | Workspaces the caller belongs to, with role | |
| `POST /workspaces/select` | Change the active workspace | Body `{ workspaceId }`. 404 if the caller is not a member |
| `GET /projects` | Projects visible to the caller in the active workspace | Read-only listing; the Projects module is not built |
| `GET /graph/neighborhood` | Nodes and edges of the learning graph | Query `focus` (entity id, optional), `depth` (1 or 2, default 1), `types` (comma-separated). Response has `truncated` |
| `GET /lessons` | Lessons with the caller's own progress | |
| `GET /lessons/{id}` | One lesson: metadata, structured body, prerequisites, own progress, and `referenceChecks` (current state of each checked citation, keyed by reference id) | |
| `POST /lessons` | Create a draft lesson for a concept | Body `{ conceptId, title, summary?, level, estimatedMinutes, widgetKey?, access?, license, body }`. 201 with id, slug and version. 403 unless the caller is a curator |
| `PUT /lessons/{id}` | Publish the next version | Same body without `conceptId`, plus `expectedVersion` and optional `changeNote`. 409 if the version is stale. The new version is a draft with unchecked citations |
| `DELETE /lessons/{id}` | Delete a lesson with all its versions | 409 while it is reviewed or a step of a learning path |
| `GET /lessons/{id}/versions` | Published versions, newest first | |
| `POST /learning-paths` | Create a learning path | Body `{ title, description?, access?, steps: [{ lessonId, note? }] }`. 201. Curators only (403) |
| `PUT /learning-paths/{id}` | Replace a path's fields and steps | Same body plus `expectedVersion`. 409 if the version is stale |
| `DELETE /learning-paths/{id}` | Delete a path | Lessons and progress are kept |
| `GET /publications` | Bibliographic records of the active workspace, newest first, with coverage numbers and works per year | Query `year`, `limit` (1 to 200, default 100), `offset`. Read-only |
| `GET /publications/{id}` | One record with authors and versions | 404 outside the caller's workspace or read access |
| `GET /members` | Members of the active workspace with their review and curation rights | 403 for guests |
| `PUT /members/{userId}/rights` | Designate a reviewer or curator, or take that back | Body `{ canReview, canCurate }`. Owner, admin or PI only (403). 404 to guests and for people outside the workspace. 400 when the target is a guest or the PI |
| `GET /lessons/{id}/progress` | The caller's progress on a lesson | |
| `PUT /lessons/{id}/progress` | Set the caller's progress | Body `{ status }` with `not_started`, `in_progress` or `completed`. Idempotent |
| `GET /lessons/{id}/reference-checks` | History of citation checks of a lesson, newest first | Readable by whoever can read the lesson; checker names are null for guests |
| `POST /lessons/{id}/reference-checks` | Record a check of one citation | Body `{ referenceId, outcome, note? }` with `outcome` `confirmed`, `problem` (note required) or `withdrawn`. 403 if not a reviewer, 404 if the lesson is not readable or has no such citation, 409 if the citation is already in that state |
| `GET /learning-paths` | Paths and their steps with own progress | Steps the caller cannot read are omitted |
| `POST /concepts` | Create a draft concept | Body `{ type, title, summary?, tags?, access? }`. 201 with id, slug and version. 403 unless the caller is a curator |
| `GET /concepts/{id}` | One concept with its links, lessons and edit history | History is empty for guests |
| `PUT /concepts/{id}` | Save a new version | Same body plus `expectedVersion` and optional `changeNote`. 409 if the version is stale. Returns the record to draft |
| `DELETE /concepts/{id}` | Delete a concept with its links | 409 while a lesson teaches it or while it is reviewed |
| `POST /links` | Create a draft link | Body `{ sourceId, targetId, type, rationale, access? }` with `type` `requires`, `uses` or `related_to`. 409 for a duplicate, 400 for a prerequisite loop |
| `DELETE /links/{id}` | Remove a link | |
| `GET /reviews/queue` | Reviewer's work list and counts for the active workspace | 403 unless the caller is a reviewer |
| `POST /reviews` | Record a review decision | Body `{ targetType, targetId, decision, note? }` with `targetType` `entity`, `relationship` or `lesson` and `decision` `approved` or `reopened`. 403 if not a reviewer, 404 if the record is not readable, 409 if the decision does not fit the current status |
| `GET /reviews` | Review history of one record | Query `targetType`, `targetId`. Empty for guests |
| `GET /search` | Full-text search over readable concepts and lessons | Query `q` (2 to 120 characters), `limit` (1 to 50, default 20) |

Endpoints named in `PROJECT_SPEC.md` for later modules (`/publications`,
`/artifacts`, `/compute`, `/assistant`, `/exports`) do not exist yet.

## Example

```bash
# Sign in (the Origin header is required for POST and PUT)
curl -c cookies.txt -H 'Origin: http://localhost:3000' -H 'Content-Type: application/json' \
  -d '{"email":"student.north@atlas-demo.example","password":"<DEMO_USER_PASSWORD from .env>"}' \
  http://localhost:3000/api/v1/auth/login

curl -b cookies.txt http://localhost:3000/api/v1/lessons
```
