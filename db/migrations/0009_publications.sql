-- 0009_publications: the bibliographic catalog of a workspace (phase 2, first slice).
--
-- This slice stores bibliographic metadata only: what was published, when,
-- where and by whom. It holds no full text, no extracted claims and no links
-- to people of the workspace. Records are loaded by the seed (synthetic) and
-- are read-only for application users; importing and curating arrive with
-- their own functions.
--
-- Rules the schema encodes (PROJECT_SPEC.md section 5):
-- - An author list is text as printed on the publication. It is not linked to
--   workspace members, so coauthorship can never be read as membership.
-- - A preprint and its published version are two records of one work. The
--   earlier version points to the published one with version_of and is
--   counted once in statistics.
-- - How a work relates to the group (led by it, collaboration, earlier
--   affiliation) is recorded by a person; the default is 'unverified'.
-- - A date carries its precision.

create type public.publication_type as enum
  ('journal_article', 'preprint', 'conference_paper', 'thesis', 'book_chapter', 'other');
create type public.group_relation as enum
  ('group_led', 'collaboration', 'prior_affiliation', 'unverified');
create type public.date_precision as enum ('year', 'month', 'day');
create type public.publication_source as enum ('synthetic', 'manual', 'openalex', 'crossref', 'bibtex');

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (length(btrim(title)) between 3 and 500),
  type public.publication_type not null,
  published_on date not null,
  date_precision public.date_precision not null default 'year',
  venue text not null default '' check (length(venue) <= 300),
  -- Stored normalized: lower case, without resolver prefix.
  doi text check (doi is null or (doi = lower(doi) and doi ~ '^10\.[0-9]{4,9}/[^[:space:]]+$' and length(doi) <= 300)),
  group_relation public.group_relation not null default 'unverified',
  -- Set on an earlier version (usually a preprint); names the published record.
  version_of uuid,
  access public.access_level not null default 'workspace',
  review_status public.review_status not null default 'draft',
  source public.publication_source not null,
  source_note text not null default '' check (length(source_note) <= 500),
  is_demo boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  check (access in ('workspace', 'guest_shared')),
  check (version_of is null or version_of <> id),
  -- A version always belongs to the same workspace as the published record.
  foreign key (version_of, workspace_id)
    references public.publications (id, workspace_id) on delete set null (version_of)
);

-- One record per DOI in a workspace.
create unique index publications_doi_idx on public.publications (workspace_id, doi) where doi is not null;
create index publications_workspace_date_idx on public.publications (workspace_id, published_on desc);
create index publications_version_of_idx on public.publications (version_of) where version_of is not null;

create trigger publications_touch before update on public.publications
  for each row execute function app.touch_updated_at();

-- Versions do not chain: a record that is a version of another cannot itself
-- have versions, so "count each work once" stays a simple rule.
create function app.guard_publication_versions() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.version_of is not null then
    if exists (select 1 from public.publications p where p.id = new.version_of and p.version_of is not null) then
      raise exception 'the published record is itself a version of another record' using errcode = '23514';
    end if;
    if exists (select 1 from public.publications p where p.version_of = new.id) then
      raise exception 'a record that has versions cannot become a version of another record' using errcode = '23514';
    end if;
  end if;
  return new;
end
$$;

create trigger publications_version_guard
  before insert or update of version_of on public.publications
  for each row execute function app.guard_publication_versions();

-- Authors as printed on the publication, in order. Deliberately not linked to
-- profiles or memberships.
create table public.publication_authors (
  publication_id uuid not null,
  workspace_id uuid not null,
  position integer not null check (position >= 1),
  display_name text not null check (length(btrim(display_name)) between 1 and 200),
  affiliation text not null default '' check (length(affiliation) <= 300),
  primary key (publication_id, position),
  foreign key (publication_id, workspace_id)
    references public.publications (id, workspace_id) on delete cascade
);

alter table public.publications enable row level security;
alter table public.publication_authors enable row level security;

create policy publications_select on public.publications
  for select to authenticated
  using (app.can_read(workspace_id, null, access, created_by));

-- An author row is visible exactly when its publication is.
create policy publication_authors_select on public.publication_authors
  for select to authenticated
  using (exists (select 1 from public.publications p where p.id = publication_authors.publication_id));

-- Read-only for application users in this slice.
grant select on public.publications, public.publication_authors to authenticated;
