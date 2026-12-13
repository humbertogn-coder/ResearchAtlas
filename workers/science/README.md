# workers/science (planned, phase 2)

Python workers for bibliographic ingestion, document parsing and scientific
log parsers will live here. Nothing is implemented yet.

Planned first contents (see `docs/roadmap.md`, phase 2):

- OpenAlex and Crossref metadata retrieval with snapshots, retries and idempotency.
- Deterministic deduplication (DOI, identifiers, title/year/author).
- Typed extraction schemas shared with `packages/domain`.

Rules that already apply: external documents and logs are untrusted input, no
licensed full text or private data enters this repository, and LLM use is
optional, budgeted and reviewed.
