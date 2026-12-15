import { z } from 'zod';

/**
 * Bibliographic records (phase 2). These helpers are pure so the catalog
 * rules can be tested without a database or any real publication data.
 */

export const publicationTypes = ['journal_article', 'preprint', 'conference_paper', 'thesis', 'book_chapter', 'other'] as const;
export type PublicationType = (typeof publicationTypes)[number];
export const publicationTypeLabels: Record<PublicationType, string> = {
  journal_article: 'Journal article',
  preprint: 'Preprint',
  conference_paper: 'Conference paper',
  thesis: 'Thesis',
  book_chapter: 'Book chapter',
  other: 'Other',
};

export const groupRelations = ['group_led', 'collaboration', 'prior_affiliation', 'unverified'] as const;
export type GroupRelation = (typeof groupRelations)[number];
export const groupRelationLabels: Record<GroupRelation, string> = {
  group_led: 'Led by the group',
  collaboration: 'Collaboration',
  prior_affiliation: 'Earlier affiliation',
  unverified: 'Not verified',
};

export const datePrecisions = ['year', 'month', 'day'] as const;
export type DatePrecision = (typeof datePrecisions)[number];

export const publicationListQuerySchema = z.object({
  year: z.coerce.number().int().min(1800).max(2200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

/**
 * A DOI in the form the database stores: lower case, without a resolver
 * prefix. Returns null when the text is not a DOI.
 */
export function normalizeDoi(input: string | null | undefined): string | null {
  if (!input) return null;
  const text = input
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim()
    .toLowerCase();
  return /^10\.[0-9]{4,9}\/\S+$/.test(text) && text.length <= 300 ? text : null;
}

/** A title reduced to what two spellings of the same title share: letters and digits, lower case, no accents. */
export function titleKey(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Show a date no more precisely than it is known. `iso` is YYYY-MM-DD. */
export function formatPublicationDate(iso: string, precision: DatePrecision): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  if (precision === 'year') return String(year);
  const monthName = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1];
  return precision === 'month' ? `${monthName} ${year}` : `${day} ${monthName} ${year}`;
}

export interface WorkCountInput {
  year: number;
  /** Set when the record is an earlier version of another record. */
  versionOf: string | null;
}

/**
 * Works per year, every year between the first and the last included, so a
 * year without publications shows as zero instead of disappearing. A record
 * that is an earlier version of another is not counted: one work, one count.
 */
export function countWorksByYear(records: WorkCountInput[]): { year: number; count: number }[] {
  const works = records.filter((record) => record.versionOf === null);
  if (works.length === 0) return [];
  const counts = new Map<number, number>();
  for (const work of works) counts.set(work.year, (counts.get(work.year) ?? 0) + 1);
  const years = [...counts.keys()];
  const result: { year: number; count: number }[] = [];
  for (let year = Math.min(...years); year <= Math.max(...years); year += 1) result.push({ year, count: counts.get(year) ?? 0 });
  return result;
}

export interface DuplicateInput {
  id: string;
  title: string;
  year: number;
  doi: string | null;
  type: PublicationType;
  versionOf: string | null;
}

export type DuplicateReason = 'same_doi' | 'same_title_same_year' | 'preprint_and_published';

export interface DuplicateCandidate {
  a: string;
  b: string;
  reason: DuplicateReason;
}

/**
 * Pairs of records that may describe the same work, for a person to decide.
 * Nothing is merged automatically.
 *
 * - same DOI after normalization: almost certainly one record imported twice;
 * - same title and year: likely the same work from two sources;
 * - same title, one a preprint, published within two years of each other:
 *   likely a preprint and its published version.
 *
 * Pairs already linked as versions are not reported. Each pair is reported
 * once, with the strongest reason.
 */
export function findDuplicateCandidates(records: DuplicateInput[]): DuplicateCandidate[] {
  const candidates: DuplicateCandidate[] = [];
  const keys = records.map((record) => ({ doi: normalizeDoi(record.doi), title: titleKey(record.title) }));
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const a = records[i]!;
      const b = records[j]!;
      if (a.versionOf === b.id || b.versionOf === a.id) continue;
      let reason: DuplicateReason | null = null;
      if (keys[i]!.doi && keys[i]!.doi === keys[j]!.doi) reason = 'same_doi';
      else if (keys[i]!.title.length >= 12 && keys[i]!.title === keys[j]!.title) {
        const onePreprint = (a.type === 'preprint') !== (b.type === 'preprint');
        if (onePreprint && Math.abs(a.year - b.year) <= 2) reason = 'preprint_and_published';
        else if (a.year === b.year) reason = 'same_title_same_year';
      }
      if (reason) candidates.push({ a: a.id, b: b.id, reason });
    }
  }
  return candidates;
}
