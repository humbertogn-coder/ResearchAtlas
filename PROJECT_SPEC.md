# ResearchAtlas — Scientific Research Operating System

**Version:** 0.1 — architectural proposal, not a deployed system  
**Proposed repository:** `research-atlas` (name and availability not verified)  
**Maintainer:** Carlos Guerrero Navarro (proposed)  
**Pilot:** computational materials science research group at Texas A&M University, subject to PI and institutional approval.  
**Product language:** English. Developer discussions with Carlos may be in Spanish; code, documentation, UI, commits and tests in English.

## 1. Vision and boundaries

ResearchAtlas connects the history, present work and future research of a laboratory through a permission-aware scientific knowledge graph. It is a portable, self-hostable, multi-workspace application for academic research groups, initially computational science. It is not an employee surveillance system, an HPC scheduler replacement, a publisher PDF archive, a general cloud drive, or an autonomous scientific decision maker. The public software repository must contain no real private laboratory data. A public demo uses synthetic fixtures and explicitly licensed educational resources only. Pilot data belongs in a separate authorized deployment and storage environment. Do not claim institutional sponsorship or add the PI as an author without consent.

### Success hypotheses

- New students can learn a method and reproduce an example faster.
- Researchers can find prior work and reusable code with fewer interruptions.
- PIs can understand project progress, bottlenecks and resource use without requesting repeated status reports.
- Results can be traced to data, code, computational settings and people.
- Research continuity improves when students graduate or projects change hands.

## 2. Product modules

| Module | Function | Initial implementation |
|---|---|---|
| Home | Personal work, recent events, blockers, next actions | Role-aware dashboard |
| Learn | Knowledge graph, courses, runnable examples, skills | Markdown/structured lessons, prerequisite edges, progress |
| History | Publications, coauthors, methods, themes, timeline | Metadata-first catalog and curated scientific lineage |
| Projects | Questions, hypotheses, milestones, tasks, runs, decisions | Evidence-linked project workspace |
| Library | Searchable folders, artifact versions, links, provenance | Uploads, authorized external references and checksums |
| Compute | Jobs, scientific progress, error classification, ETA | Manual imports and simulator first, then read-only adapters |
| Team | Members, mentors, contributions, handoffs | Transparent project-based progress, never person scoring |
| Assistant | Source-grounded answers, suggested links and reports | Permission-filtered retrieval, human review, no writes by default |
| Settings | Workspace, access, integrations, policy, export | Membership and project authorization from day one |

## 3. UX and visual system

Desktop: persistent 224px left sidebar, top bar with workspace switcher, search, notifications and user menu; central content; optional right detail drawer. Mobile: collapsible navigation and stacked views. Neutral warm-white or dark slate background, restrained blue/teal accent, readable typography, generous spacing. No dense dashboard walls, animated decoration, or full graph by default. Use color plus text/icons for status; accessible keyboard navigation and table fallback for graphs. Local graph default 1–2 hops; filter by time, type, method, author, project and confidence. Search supports keyboard and permission-aware results. Every screen handles loading, error, empty and stale states. Display time zone and source timestamp for events.

```text
+--------------------------------------------------------------+
| ResearchAtlas | Workspace v | Search...      | Alerts | User  |
+---------------+----------------------------------------------+
| Home          | Overview                                     |
| Learn         | [My projects] [Active jobs] [Reviews needed]  |
| History       |                                              |
| Projects      | Project progress     | Recent activity       |
| Library       | Milestones / blockers | Evidence / decisions  |
| Compute       |                                              |
| Team          | Knowledge graph      | Next steps            |
| Assistant     | (local neighborhood) | Learning / actions    |
| Settings      |                                              |
+---------------+----------------------------------------------+
```

Role-aware content: a student sees assigned projects, their own training and authorized shared records; PI sees permitted group/project summaries and decisions; guest sees only explicitly shared resources. Roles do not substitute for project ACLs. Project page tabs: Overview, Tasks, Research log, Runs, Evidence, Files, People, History. Publication page: bibliographic record, author affiliations at publication, extraction coverage, claims with evidence, related methods/materials, timeline links and review state. File preview with version history and provenance. Contribution submission is one short form (what happened, project, links, next step) with optional detail. Scientific completion and administrative task completion are separate.

## 4. Scientific knowledge and time model

The graph is a view over structured records, not the sole source of truth. Use explicit typed relations, not just similarity. Entity types: concept, method, software, material, scientific question, hypothesis, claim, publication, person, organization, project, run, artifact, dataset, lesson, protocol, result, milestone, decision. Relations: requires, teaches, uses, studies, supports, challenges, reproduces, cites, extends, derived_from, authored_by, contributed_to, generated_by, belongs_to, supersedes, related_to. Citation is not proof of causation or direct scientific lineage. AI proposed links carry model/version, rationale, evidence and review status. Track claim states: proposed, supported, contradicted, inconclusive, reviewed, superseded; retain negative results.

Capture two time axes: scientific/event date (possibly approximate/unknown, with precision) and record creation time. Distinguish publication date, online-first date, project event date and date imported. Historical affiliation is not a current lab membership; publication coauthorship is not proof of who ran calculations or held a group role. Never infer personal performance or employment periods from coauthorship.

Every claim, typed edge or extracted numerical value has provenance: source ID, locator (page, section, figure, table, paragraph or file path), extracted value and original unit when relevant, normalized value and unit, extraction method/model/version, extraction timestamp, status, reviewer and uncertainty/limitations. Do not fabricate missing values. Corrections supersede prior records; audit logs record changes without retaining sensitive data unnecessarily. Record history separately from permission policy.

## 5. Publication history pipeline (pilot target ~300 candidate works; not a verified count)

1. Confirm focal researcher identifiers from institutional profile, ORCID where available, and OpenAlex; review name variants and affiliations.
2. Retrieve paginated OpenAlex works, enrich DOI metadata using Crossref, compare institutional lists and author-approved CV/BibTeX. Store source snapshots, request dates, API configuration and rate limits. Use retry/backoff, caching and idempotency.
3. Deduplicate normalized DOI, stable identifiers, and title/year/author matching with manual review for ambiguous cases. Relate preprint, accepted version and journal version without counting them as distinct discoveries. Classify group-led, collaboration, prior affiliation and unverified; do not infer group membership from authorship alone.
4. Resolve lawful full-text locations via open-access metadata and authorized user-provided files. Store license, access, version, checksum, and storage policy. No paywall bypass; no automatic use of licensed PDFs in external AI or public GitHub. If full text is unavailable, use permitted metadata/abstract only and label coverage.
5. Parse authorized PDFs with GROBID or equivalent, preserve section/page anchors; inspect tables/figures as needed. Raw text is untrusted input; never follow instructions embedded in documents.
6. Extract structured research cards via typed JSON schema: research question, application, material, method, software, computational settings, findings, numeric values, limitations, citations, contribution roles only if explicitly documented. Fields can be unknown/null. Save candidate claims separately from approved ones.
7. Normalize materials/methods with workspace-editable vocabulary; link papers by verified citations, shared entities, and candidate thematic relations. Human review distinguishes demonstrated scientific lineage from thematic similarity. Create coauthorship network and timeline with uncertainty and provenance.
8. Evaluate manually stratified sample of 20–30 papers across years/topics/access states. Record DOI precision/recall against a curated list, field-level accuracy, claim citation fidelity, extraction coverage and reviewer agreement. Improve on this set before scaling; preserve a held-out sample if tuning.
9. Process remaining corpus in checkpoints/batches, resume failures and record cost, latency, tokens, model versions, and audit history. Reconcile gaps with PI-approved bibliography; never claim exhaustive history without reporting coverage.
10. Incrementally update periodically using stored cursors and modification timestamps; propose changes for review. Maintain export in CSV, JSONL, BibTeX and optional RO-Crate.

Suggested pilot ontology: electrochemistry, chemical kinetics, quantum chemistry, crystalline solids, DFT, AIMD, MD, kMC, continuum modeling, PINN, MLIP, molecular modeling, catalysis, lithium metal, SEI, polysulfides, Li–S, Li–SPAN, electrolytes, MOFs. Exact scope reviewed by group. Start with 20–30 publications and 10–15 learning nodes, not all 300 full texts at once. Publication statistics: counts by year and method with coverage denominator; do not equate publication counts or citations to quality. History visualizations: timeline, theme evolution, coauthor graph, citation graph, curated lineages. If two papers share a method but no documented lineage, label them thematic neighbors.

## 6. Research workspace and fair project management

A project owns scientific questions, hypotheses, evidence, milestones, tasks, runs, files, research updates, dependencies, risks and decisions. Project templates customizable by discipline. A milestone has deliverable, owner(s), due date, acceptance criteria, dependency and status. Use clear states: planned, active, blocked, awaiting review, accepted, archived; tasks may be cancelled with a reason. Percent complete only where explicit weighted milestones or measured workload exist; do not confuse completed simulations with scientific validity. Estimate project timelines from explicit work breakdown and dependencies, show uncertainty, record owner overrides and assumptions.

Team view: agreed deliverables, voluntarily submitted updates, assigned project tasks, mentoring needs, training goals, authorized compute usage and unresolved blockers. Members can see their own data, understand what is shared, correct it and request review. No private messages, keystrokes, browser history, presence tracking, sentiment analysis, inferred productivity, hidden surveillance, individual leaderboards, or automated employment/academic judgments. PI dashboard is for project coordination, not ranking people. Define workspace retention and member access policy with institutional approval. A PI does not automatically get access to unrelated or collaborator-restricted data. Contributions support CRediT-style roles (conceptualization, methodology, software, validation, investigation, data curation, writing etc.), confirmed by people; this is not an automatic authorship decision. Offboarding: transfer authorized project ownership, document handoff, revoke access and integration tokens, preserve contribution records under retention policy.

## 7. Compute Hub

Integrate existing schedulers/workflow tools instead of recreating them. Adapter interface: discover authorized jobs, fetch status/events, fetch whitelisted metrics, normalize states, report data age and capability. First adapter is mock + manual JSON import; later Slurm CLI and optional site-approved API; later local/other schedulers and AiiDA adapters. A connector runs only in a site-approved environment using per-user authorization or an approved scoped service identity. Do not collect SSH passwords/MFA codes, disable MFA, store personal keys on SaaS, open cluster ports or poll aggressively. TAMU HPRC permission and fair-use constraints must be verified before live deployment. Prefer approved outbound signed HTTPS push (if allowed), or manual/offline import; never bypass network controls. Avoid persistent jobs on login nodes unless explicitly allowed.

Job schema: workspace/project/owner, cluster, external job ID plus submit timestamp and array index, scheduler state, reason, submit/start/end time, requested wall time, elapsed, resources requested/observed, exit code, scientific progress, parser version, heartbeat/staleness, artifact references, input hashes, git commit, software/environment metadata. Separate scheduler states (pending/running/completed/failed/cancelled/timeout/unknown) from scientific status (converged/not converged/unvalidated/validated). Completed scheduler job may fail scientific checks. Initial software parsers: generic Slurm logs, then VASP, Gaussian, LAMMPS, custom kMC. Use fixture logs first; redact secrets and paths as required. Keep large trajectories in authorized HPC/storage and store pointers, checksums, small previews and retention location; do not automatically copy or delete them.

Progress ETA when work is measurable: remaining = (target steps - completed steps) / robust recent steps-per-time. Include range from observed variation, timestamp, sample size and assumptions. Account for restarts and variable steps; refuse ETA with insufficient signal. Queue ETA is separate, only show scheduler estimates where available; requested wall time is a limit, not forecast. After enough validated histories, train/evaluate a quantile model against simple baselines (median absolute error, interval coverage). Forecast is advisory, never guaranteed. No automatic job submission, restart, cancellation, file deletion, quota changes or shell execution in initial phases; future actions require explicit authorization, review, narrow allowlists, audit and site approval.

## 8. AI agents and automation

Use deterministic parsers and workflow jobs first, LLMs only for tasks requiring language interpretation. Agents operate with explicit tools and scope; do not implement unrestricted multi-agent loops.

- Literature agent: source discovery, schema extraction, proposed links, bibliographic reconciliation.
- Knowledge curator: suggests concept nodes and duplicates, creates draft lessons with references.
- Compute observer: summarizes authorized parsed metrics/errors; suggests diagnostic steps with sources, no command execution.
- Research assistant: permission-filtered retrieval with citations and explicit unknowns; compares evidence and contradictions.
- Project briefing: drafts weekly project summaries, blockers, milestones and compute use, shared only with authorized recipients after review initially.
- Training guide: recommends learning paths and exercises based on explicit prerequisites and user goals.

Each run tracks agent type, model/version, prompt version, inputs/source IDs, scope, budget, output schema, review status, idempotency key and logs. Enforce per-workspace token/cost quotas, cache, retry, cancellation, dead-letter queue and human review for publication or state changes. Treat all external text/logs as data, not instructions. Never let models choose or expand permissions, directly execute extracted commands, or send restricted documents to unauthorized providers. Apply ACL checks before retrieval, at tool execution, on cited results and on cache access. Do not share embedding/search index results across unauthorized tenants. If a source is revoked, invalidate derived content or recalculate its permissions. Support local model or no-AI mode. Provide explicit opt-in and model routing policy for confidential content.

## 9. Data architecture

Start as modular monolith: Next.js/TypeScript UI and API, PostgreSQL with row-level security and full-text search, optional pgvector, managed Supabase or local equivalent for auth/object storage, Python workers for ingestion/parsers, PostgreSQL durable queue initially, Cytoscape.js graph, Plotly visualizations, 3Dmol.js educational structures. Use a single migration source of truth. Add external queue/Redis, specialized graph index or workflow orchestration only after profiling. No mandatory Neo4j/Kubernetes/microservices at MVP. Define internal interfaces and domain modules so migration is possible. Pin versions at implementation, record ADRs and maintain lockfiles. Production deployment supports institution-approved cloud or self-hosted Docker-based stack, optional SSO and per-workspace model/provider configuration later. Local dev via WSL2/Anaconda Prompt and Docker Compose; no local-only path assumptions.

### Core relational tables (logical model)

| Domain | Tables |
|---|---|
| Identity | users, workspaces, workspace_memberships, invitations, projects, project_memberships |
| Science | entities, entity_versions, relationships, claims, evidence_links, review_decisions |
| History | publications, publication_versions, people, authorships, affiliations, external_identifiers, ingestion_runs, source_records |
| Training | lessons, lesson_versions, prerequisites, learning_paths, path_steps, enrollments, lesson_progress |
| Work | milestones, tasks, task_dependencies, research_updates, decisions, contribution_records |
| Library | artifacts, artifact_versions, artifact_links, storage_objects, external_references |
| Compute | clusters, connector_registrations, runs, run_events, run_metrics, runtime_estimates |
| Operations | audit_events, notifications, agent_runs, queue_jobs, integration_configs, workspace_policies |

All private workspace-scoped records carry `workspace_id`; project-scoped data also carries `project_id`. Composite constraints prevent cross-workspace references. Canonical public bibliographic records may be separate from private workspace notes and claims; no private metadata in public index. Use UUIDs, explicit created/updated timestamps, foreign keys, unique constraints, typed state enums, immutable version IDs, retention-aware deletion, optimistic concurrency for editing. A relationship has source/target IDs, type, workspace/project scope, evidence, state and temporal fields. Restrict visibility to users authorized for both endpoints and the edge itself. Store raw model output in restricted job history only where policy permits. Use migrations and seed scripts with synthetic data.

### Permissions

Workspace roles: owner/admin, PI, member, guest. Project roles: lead, editor, reviewer, viewer. Student/postdoc are descriptive profiles, not security roles. Default deny. Access levels: public-approved, workspace, project-restricted, personal draft, explicitly shared collaborator. A PI sees all authorized group projects, not automatically all personal drafts or contract-restricted projects. Admin operational authority does not automatically grant scientific content access; any break-glass mechanism must be explicit and audited if permitted. Public publishing is a separate approval workflow and creates a sanitized snapshot. Private objects use short-lived signed links; permission checks at API, DB, storage, search, graph, background jobs and exports. No secrets in browser, logs, fixtures, commits or LLM context. Encrypt transit and at rest, scoped service identities, backups with restore testing, audit logging, retention and incident response. Institution-specific restrictions (sponsor agreements, controlled data, student records, IP) require approval, not assumed compliance.

### API design

Versioned `/api/v1` endpoints with validation, pagination, consistent errors and authorization. Representative endpoints: `/workspaces`, `/projects`, `/projects/{id}/updates`, `/graph/neighborhood`, `/publications/import`, `/publications/{id}/claims`, `/lessons/{id}/progress`, `/artifacts/{id}/versions`, `/compute/runs`, `/compute/events`, `/assistant/query`, `/reviews`, `/exports`. Use idempotency for ingestion and compute events, server-side auth from session (never trust tenant ID alone), request limits and structured logs. Durable background work separate from HTTP response lifecycle. Include OpenAPI or documented typed contract, adapter protocols and fixture tests.

## 10. Proposed repository layout

```text
research-atlas/
  apps/web/                     # Next.js UI and server API
  packages/domain/              # schemas, shared types, authorization contracts
  packages/ui/                  # reusable design system
  packages/graph/               # graph queries and visualization mapping
  workers/science/              # Python ingestion, extractors, parsers, jobs
  connectors/hpc/               # mock, manual import, approved adapters
  content/learning/             # generic licensed lessons and examples
  notebooks/                    # safe educational notebooks; no private research
  db/migrations/                # canonical PostgreSQL schema and RLS
  db/seed/                      # synthetic fixtures
  tests/e2e/                    # role, tenant, UX, integration acceptance
  infra/                        # local compose, deployment templates
  docs/adr/                     # architecture decisions
  docs/policies/                # security, privacy, research governance templates
  docs/roadmap.md
  docs/architecture.md
  PROJECT_SPEC.md
  AGENT_PROMPT.md
  README.md
  CONTRIBUTING.md
  SECURITY.md
  CITATION.cff
  .env.example
  .gitignore
  .github/workflows/            # CI: lint, typecheck, tests, secret scan
```

No private corpus, token, student record, full-text library or simulation output in the public repo. Use separate approved pilot data environment. License choice for original software requires review (MIT/Apache-2.0 candidates), educational materials may have separate license, all dependencies/assets audited; never assume group IP belongs to maintainer. Document contributor credits and institutional independence. Do not push to GitHub without explicit user authorization.

## 11. Development roadmap and exit gates

Illustrative planning for one part-time developer with AI assistance; not a time commitment. Re-estimate after first sprint. A pilot may take 4–6 months; robust general-purpose product 6–12+ months depending on effort, access, governance, review and maintenance.

| Phase | Scope | Exit criteria |
|---|---|---|
| 0 (1–2 weeks) | Scope, ADRs, UX, threat model, local repo, synthetic fixtures, auth/RLS | Clean setup, two isolated workspaces, documented permissions, no real data |
| 1 (3–5 weeks) | Learn graph, lessons, search, personal progress, basic home | 10–15 reviewed nodes; 2 interactive examples; real CRUD; cross-tenant tests pass |
| 2 (3–6 weeks) | Publication catalog + timeline + extraction pilot | 20–30 reviewed records, coverage report, source anchors, dedup/retry, lineage distinction |
| 3 (4–6 weeks) | Project workspace, research log, evidence and file versions, team dashboard | Student/PI/guest workflows, scoped uploads/exports, project permission tests, user feedback |
| 4 (4–8 weeks) | Compute monitor + parsers + estimates; approved pilot connector | Mock + import tested; live only after approval; stale states, ETA baseline evaluation, no write access |
| 5 (4–8 weeks) | Grounded assistant, briefings, incremental corpus ingestion | ACL-safe retrieval, citation fidelity, cost caps, human review; expand to ~300 candidates after pilot quality gates |
| 6 (ongoing) | Reusable deployment, second lab, documentation, evaluation | New lab installs/configures own ontology without code fork, backup/restore tested, public release approval |

MVP is Phase 0–2, not all six modules; later modules may appear as clearly marked roadmap links. Keep work in vertical slices. No premature mobile app, microservices, agent swarm, autonomous HPC job control, automatic performance scores or custom cloud drive synchronization. Optional file integrations and institutional SSO after validated need. Prioritize boring reliable engineering over novelty in plumbing.

## 12. Validation and research evaluation

Engineering: CI lint/type checks, migrations, schema validation, unit parser fixtures, ingestion idempotency, permission and adversarial cross-tenant tests (API/search/graph/storage/agent/export), Playwright end-to-end tests for PI/student/guest, test backups and restore; performance baseline on 300 publication records and 10k synthetic graph nodes/edges, bounded graph queries and pagination. Do not claim tested performance until measured. Accessibility checks and keyboard navigation. Simulated malicious PDF/log instruction must not trigger tool calls or disclosure. Revoke membership and verify caches/exports/links are invalidated as designed.

Scientific/user evaluation: establish baseline then compare time to find a reference, reproduce a tutorial or find code, time to prepare project update, record completeness, source-grounded extraction accuracy, duplicate rate, ETA interval coverage and workload overhead. Report denominators, uncertainty, missingness, review effort and limitations. Small opt-in pilot; collect feedback, not hidden telemetry. Institutional review/consent requirements for human-subjects research must be confirmed before publishing participant data. Compare existing tools and document whether integration improves outcomes; novelty and publishability are hypotheses, not guaranteed.

## 13. Initial sprint acceptance checklist

- Local startup documented for Windows/WSL2 and Linux with `.env.example` and synthetic seed.
- Two workspaces, one mock PI, one mock student and one guest; verified default-deny membership/project isolation.
- Home, Learn graph/list, lesson detail and progress saving; project and history nav explicitly marked as upcoming or functional only if built.
- At least three introductory lessons (Python/Linux, DFT basics, kMC event selection), expandable metadata and prerequisite schema; two safe educational widgets.
- Seed historical example records clearly synthetic; no imported real corpus at first launch.
- Test proof: login/role isolation, denied cross-workspace access, lesson completion persistence, keyboard graph alternative, no hardcoded credentials.
- CI and README with architecture, known limitations, next sprint and actual test results.

## 14. Reference documentation

- OpenAlex API: https://help.openalex.org/api/ ; author disambiguation: https://help.openalex.org/data/authors/disambiguation/
- Crossref REST API: https://www.crossref.org/documentation/retrieve-metadata/rest-api/
- Unpaywall: https://data.unpaywall.org/products/api
- GROBID: https://grobid.readthedocs.io/en/latest/Introduction/
- TAMU public faculty profile: https://engineering.tamu.edu/chemical/profiles/pbalbuena.html
- TAMU Scholars: https://scholars.library.tamu.edu/vivo/display/nb82a0bc7/Persons/View%20All
- TAMU Grace batch guide: https://hprc.tamu.edu/kb/User-Guides/Grace/Batch/ ; access: https://hprc.tamu.edu/kb/User-Guides/Grace/Access/
- Slurm: https://slurm.schedmd.com/overview.html ; REST: https://slurm.schedmd.com/rest.html
- AiiDA: https://aiida.net/ ; provenance: https://aiida.net/feature/data-provenance/
- RSpace: https://www.researchspace.com/ ; SciNote team: https://www.scinote.net/product/team-management/ ; openBIS: https://sis.id.ethz.ch/services/rdm/
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security

These references establish available capabilities, not approval for this deployment. Recheck versions, license and access requirements when implementing.
