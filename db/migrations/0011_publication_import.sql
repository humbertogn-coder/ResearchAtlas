-- 0011_publication_import: a source for records imported from a metadata file.
--
-- `npm run publications:import` (scripts/publications.mjs, ADR 0018) loads
-- bibliographic records from a CSV file prepared outside the app, for example
-- a list kept by the group. Such records are neither typed in the app
-- ('manual') nor fetched from a bibliographic service ('openalex', 'crossref'),
-- so they get their own source value. The file name and what it was built
-- from go into source_note.

alter type public.publication_source add value if not exists 'file';
