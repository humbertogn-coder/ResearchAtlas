// Types for publication-import.mjs, used by tests/db/publication-import.test.ts.
import type pg from 'pg';

export const PUBLICATION_TYPES: readonly string[];
export const GROUP_RELATIONS: readonly string[];
export const CSV_COLUMNS: readonly string[];

export interface CsvRecord {
  line: number;
  cells: string[];
}
export function parseCsv(text: string): { header: string[]; records: CsvRecord[] };
export function normalizeDoi(input: string | null | undefined): string | null;
export function titleKey(title: string): string;

export interface PublicationRow {
  line: number;
  title: string;
  titleKey: string;
  doi: string | null;
  type: string;
  venue: string;
  publishedOn: string;
  precision: 'year' | 'month' | 'day';
  groupRelation: string | null;
  authors: string[] | null;
}
export function validatePublicationRows(parsed: { header: string[]; records: CsvRecord[] }): {
  rows: PublicationRow[];
  problems: string[];
  warnings: string[];
};

export function saveLocalWorkspace(
  client: pg.ClientBase,
  workspace: { slug: string; name: string; description?: string; discipline?: string | null; ownerEmail: string },
): Promise<{ workspaceId: string; created: boolean }>;
export function listLocalWorkspaces(
  client: pg.ClientBase,
): Promise<{ slug: string; name: string; created_at: Date; members: number; publications: number }[]>;
export function importPublications(
  client: pg.ClientBase,
  options: { workspaceSlug: string; rows: PublicationRow[]; sourceNote: string },
): Promise<{ created: number; updated: number; unchanged: number; untouched: number }>;
