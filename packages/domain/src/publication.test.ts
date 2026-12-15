import { describe, expect, it } from 'vitest';
import { countWorksByYear, findDuplicateCandidates, formatPublicationDate, normalizeDoi, publicationListQuerySchema, titleKey, type DuplicateInput } from './publication';

describe('normalizeDoi', () => {
  it('strips resolver prefixes and case', () => {
    expect(normalizeDoi('https://doi.org/10.5555/Atlas-Demo.2020.001')).toBe('10.5555/atlas-demo.2020.001');
    expect(normalizeDoi('http://dx.doi.org/10.5555/ABC')).toBe('10.5555/abc');
    expect(normalizeDoi('doi: 10.5555/abc ')).toBe('10.5555/abc');
  });

  it('returns null for text that is not a DOI', () => {
    for (const text of ['', null, undefined, 'not a doi', '10.5555', '10.12/short-prefix', '10.5555/has space', `10.5555/${'x'.repeat(400)}`]) {
      expect(normalizeDoi(text)).toBeNull();
    }
  });
});

describe('titleKey', () => {
  it('ignores case, punctuation, dashes and accents', () => {
    expect(titleKey('Lithium–Sulfur cells: from elementary steps')).toBe(titleKey('lithium sulfur cells from elementary steps'));
    expect(titleKey('Über die Reaktionsgeschwindigkeit')).toBe('uber die reaktionsgeschwindigkeit');
  });

  it('keeps titles that differ in a word apart', () => {
    expect(titleKey('Diffusion in solid electrolytes')).not.toBe(titleKey('Diffusion in liquid electrolytes'));
  });
});

describe('formatPublicationDate', () => {
  it('shows no more than is known', () => {
    expect(formatPublicationDate('2023-01-01', 'year')).toBe('2023');
    expect(formatPublicationDate('2022-09-01', 'month')).toBe('September 2022');
    expect(formatPublicationDate('2019-03-14', 'day')).toBe('14 March 2019');
  });
});

describe('countWorksByYear', () => {
  it('counts a work once when it has an earlier version, and keeps empty years', () => {
    const counts = countWorksByYear([
      { year: 2019, versionOf: null },
      { year: 2019, versionOf: null },
      { year: 2022, versionOf: 'published' },
      { year: 2023, versionOf: null },
    ]);
    expect(counts).toEqual([
      { year: 2019, count: 2 },
      { year: 2020, count: 0 },
      { year: 2021, count: 0 },
      { year: 2022, count: 0 },
      { year: 2023, count: 1 },
    ]);
    expect(countWorksByYear([])).toEqual([]);
  });
});

describe('findDuplicateCandidates', () => {
  const record = (id: string, extra: Partial<DuplicateInput>): DuplicateInput => ({
    id,
    title: `A sufficiently long title number ${id}`,
    year: 2020,
    doi: null,
    type: 'journal_article',
    versionOf: null,
    ...extra,
  });

  it('reports the same DOI written differently', () => {
    const found = findDuplicateCandidates([record('a', { doi: '10.5555/X.1' }), record('b', { doi: 'https://doi.org/10.5555/x.1' }), record('c', { doi: '10.5555/x.2' })]);
    expect(found).toEqual([{ a: 'a', b: 'b', reason: 'same_doi' }]);
  });

  it('reports the same title in the same year, but not in different years', () => {
    const title = 'Kinetic Monte Carlo model of interphase growth';
    expect(findDuplicateCandidates([record('a', { title }), record('b', { title: `${title}.` })])).toEqual([{ a: 'a', b: 'b', reason: 'same_title_same_year' }]);
    expect(findDuplicateCandidates([record('a', { title }), record('b', { title, year: 2021 })])).toEqual([]);
  });

  it('reports a preprint and an article with the same title within two years', () => {
    const title = 'Machine-learned potential for a polymer cathode';
    const preprint = record('p', { title, type: 'preprint', year: 2022 });
    expect(findDuplicateCandidates([preprint, record('j', { title, year: 2023 })])).toEqual([{ a: 'p', b: 'j', reason: 'preprint_and_published' }]);
    expect(findDuplicateCandidates([preprint, record('j', { title, year: 2026 })])).toEqual([]);
  });

  it('does not report pairs a person already linked as versions, nor very short titles', () => {
    const title = 'Machine-learned potential for a polymer cathode';
    expect(findDuplicateCandidates([record('p', { title, type: 'preprint', versionOf: 'j' }), record('j', { title })])).toEqual([]);
    expect(findDuplicateCandidates([record('a', { title: 'Erratum' }), record('b', { title: 'Erratum' })])).toEqual([]);
  });
});

describe('publicationListQuerySchema', () => {
  it('bounds paging and coerces query strings', () => {
    expect(publicationListQuerySchema.parse({})).toEqual({ limit: 100, offset: 0 });
    expect(publicationListQuerySchema.parse({ year: '2023', limit: '10', offset: '20' })).toEqual({ year: 2023, limit: 10, offset: 20 });
    expect(publicationListQuerySchema.safeParse({ limit: '1000' }).success).toBe(false);
    expect(publicationListQuerySchema.safeParse({ year: 'soon' }).success).toBe(false);
  });
});
