import { z } from 'zod';
import type { LessonBody, LessonLevel } from './lesson';

/**
 * Languages of the interface and of learning content. English is the source
 * language of all content; Spanish is an optional translation.
 */
export const languages = ['en', 'es'] as const;
export type Lang = (typeof languages)[number];
export const DEFAULT_LANG: Lang = 'en';
/** Cookie that stores the reader's choice. */
export const LANG_COOKIE = 'ra_lang';

export const languageNames: Record<Lang, string> = { en: 'English', es: 'Español' };

export function parseLang(value: string | null | undefined): Lang {
  return value === 'es' ? 'es' : 'en';
}

/** Lesson levels as learners see them. "introductory" is shown as Basic. */
export const lessonLevelLabels: Record<Lang, Record<LessonLevel, string>> = {
  en: { introductory: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' },
  es: { introductory: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado' },
};

/** What each level means, shown next to the level filter. */
export const lessonLevelDescriptions: Record<Lang, Record<LessonLevel, string>> = {
  en: {
    introductory: 'Ideas first, with animations. Little or no math.',
    intermediate: 'Equations, numbers and code you can run, with interactive plots.',
    advanced: 'Research-level detail and open questions.',
  },
  es: {
    introductory: 'Primero las ideas, con animaciones. Poca o ninguna matemática.',
    intermediate: 'Ecuaciones, números y código que puedes ejecutar, con gráficas interactivas.',
    advanced: 'Detalle de nivel de investigación y preguntas abiertas.',
  },
};

const translatedText = z.string().trim().min(1);

/** Spanish title and summary of a concept, stored in entities.translations. */
export const entityTranslationsSchema = z
  .object({ es: z.object({ title: translatedText.max(200).optional(), summary: translatedText.max(2000).optional() }).optional() })
  .catch({});
export type EntityTranslations = z.infer<typeof entityTranslationsSchema>;

/** Spanish title, description and step notes (keyed by lesson slug) of a learning path. */
export const pathTranslationsSchema = z
  .object({
    es: z
      .object({
        title: translatedText.max(200).optional(),
        description: translatedText.max(2000).optional(),
        notes: z.record(z.string(), z.string().max(500)).optional(),
      })
      .optional(),
  })
  .catch({});
export type PathTranslations = z.infer<typeof pathTranslationsSchema>;

/** Where the text a reader sees comes from. */
export type TranslationStatus =
  /** English, the source language. */
  | 'source'
  /** A translation of the current version. */
  | 'translated'
  /** A translation of an earlier version: the English text has changed since. */
  | 'outdated'
  /** No translation exists; the English text is shown. */
  | 'missing';

export interface LocalizedLesson {
  title: string;
  summary: string;
  objectives: string[];
  assumptions: string[];
  concept: string;
  theory: string;
  code: string;
  example: string;
  status: TranslationStatus;
  /** The English version the shown translation was written from. */
  basedOnVersion: number | null;
}

/** The text of a lesson in the reader's language, falling back to English. */
export function localizeLesson(
  lesson: { title: string; summary: string; version: number; body: LessonBody },
  lang: Lang,
): LocalizedLesson {
  const english: LocalizedLesson = {
    title: lesson.title,
    summary: lesson.summary,
    objectives: lesson.body.objectives,
    assumptions: lesson.body.assumptions,
    concept: lesson.body.concept,
    theory: lesson.body.theory,
    code: lesson.body.code,
    example: lesson.body.example,
    status: lang === 'en' ? 'source' : 'missing',
    basedOnVersion: null,
  };
  if (lang === 'en') return english;
  const es = lesson.body.translations?.es;
  if (!es) return english;
  return {
    title: es.title,
    summary: es.summary,
    objectives: es.objectives,
    assumptions: es.assumptions,
    concept: es.concept,
    theory: es.theory,
    code: es.code,
    example: es.example,
    status: es.based_on_version >= lesson.version ? 'translated' : 'outdated',
    basedOnVersion: es.based_on_version,
  };
}

/** Pick a translated field when it exists. */
export function pickText<T extends string>(english: string, translations: Partial<Record<T, string>> | undefined, field: T): string {
  const value = translations?.[field];
  return typeof value === 'string' && value.trim() ? value : english;
}

/** A part of a lesson section: Markdown, or an interactive widget placed on its own line as {{widget:key}}. */
export type SectionPart = { kind: 'markdown'; text: string } | { kind: 'widget'; key: string };

const WIDGET_LINE = /^\{\{widget:([a-z0-9-]{2,60})\}\}$/;

/**
 * Split a section into Markdown and widget placeholders. Placeholders inside
 * fenced code blocks are left alone, so a lesson can show the syntax itself.
 */
export function splitSectionParts(markdown: string): SectionPart[] {
  const parts: SectionPart[] = [];
  let buffer: string[] = [];
  let fence = false;
  const flush = () => {
    const text = buffer.join('\n').trim();
    if (text) parts.push({ kind: 'markdown', text });
    buffer = [];
  };
  for (const line of markdown.split('\n')) {
    if (line.trimStart().startsWith('```')) fence = !fence;
    const match = fence ? null : WIDGET_LINE.exec(line.trim());
    if (match) {
      flush();
      parts.push({ kind: 'widget', key: match[1]! });
    } else {
      buffer.push(line);
    }
  }
  flush();
  return parts;
}

/** Widget keys placed inline in any section of a body (English and Spanish). */
export function inlineWidgetKeys(body: LessonBody): string[] {
  const texts = [body.concept, body.theory, body.code, body.example];
  const es = body.translations?.es;
  if (es) texts.push(es.concept, es.theory, es.code, es.example);
  const keys = new Set<string>();
  for (const text of texts) for (const part of splitSectionParts(text)) if (part.kind === 'widget') keys.add(part.key);
  return [...keys];
}
