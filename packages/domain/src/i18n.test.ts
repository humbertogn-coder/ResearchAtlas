import { describe, expect, it } from 'vitest';
import { inlineWidgetKeys, localizeLesson, parseLang, pickText, splitSectionParts } from './i18n';
import type { LessonBody } from './lesson';

const body: LessonBody = {
  objectives: ['Explain A.'],
  assumptions: [],
  concept: 'Intro.\n\n{{widget:sei-growth}}\n\nAfter.',
  theory: 'T',
  code: '```text\n{{widget:not-a-widget}}\n```',
  example: 'E',
  references: [],
  translations: {
    es: {
      based_on_version: 1,
      title: 'Título',
      summary: 'Resumen',
      objectives: ['Explicar A.'],
      assumptions: [],
      concept: 'Introducción.\n{{widget:sei-growth-lab}}',
      theory: 'T',
      code: 'C',
      example: 'E',
    },
  },
};

describe('languages', () => {
  it('accepts only known languages and defaults to English', () => {
    expect(parseLang('es')).toBe('es');
    expect(parseLang('fr')).toBe('en');
    expect(parseLang(undefined)).toBe('en');
  });

  it('falls back to English for missing translated fields', () => {
    expect(pickText('Title', { title: 'Título' }, 'title')).toBe('Título');
    expect(pickText('Title', { title: '  ' }, 'title')).toBe('Title');
    expect(pickText('Title', undefined, 'title')).toBe('Title');
  });
});

describe('localizeLesson', () => {
  it('shows English as the source', () => {
    const text = localizeLesson({ title: 'Title', summary: 'S', version: 1, body }, 'en');
    expect(text.title).toBe('Title');
    expect(text.status).toBe('source');
  });

  it('shows the Spanish translation of the current version', () => {
    const text = localizeLesson({ title: 'Title', summary: 'S', version: 1, body }, 'es');
    expect(text.title).toBe('Título');
    expect(text.objectives).toEqual(['Explicar A.']);
    expect(text.status).toBe('translated');
  });

  it('marks a translation of an earlier version as outdated', () => {
    const text = localizeLesson({ title: 'Title', summary: 'S', version: 3, body }, 'es');
    expect(text.status).toBe('outdated');
    expect(text.basedOnVersion).toBe(1);
  });

  it('falls back to English when there is no translation', () => {
    const english: LessonBody = { ...body, translations: undefined };
    const text = localizeLesson({ title: 'Title', summary: 'S', version: 1, body: english }, 'es');
    expect(text.title).toBe('Title');
    expect(text.status).toBe('missing');
  });
});

describe('splitSectionParts', () => {
  it('separates widget lines from Markdown', () => {
    expect(splitSectionParts(body.concept)).toEqual([
      { kind: 'markdown', text: 'Intro.' },
      { kind: 'widget', key: 'sei-growth' },
      { kind: 'markdown', text: 'After.' },
    ]);
  });

  it('leaves placeholders inside code fences alone', () => {
    expect(splitSectionParts(body.code)).toEqual([{ kind: 'markdown', text: body.code }]);
  });

  it('ignores malformed keys', () => {
    expect(splitSectionParts('{{widget:Bad Key}}')).toEqual([{ kind: 'markdown', text: '{{widget:Bad Key}}' }]);
  });

  it('lists inline widgets of both languages', () => {
    expect(inlineWidgetKeys(body).sort()).toEqual(['sei-growth', 'sei-growth-lab']);
  });
});
