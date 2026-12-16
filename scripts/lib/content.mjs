// Loads lesson sources from content/learning into the structured body stored
// in lesson_versions.body. The shape is validated again by the web app with
// the schema in packages/domain/src/lesson.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

// Spanish files use the same English headings, so both languages split the same way.
const SECTION_KEYS = { Concept: 'concept', Theory: 'theory', Code: 'code', Example: 'example' };

function readLessonFile(path, label) {
  const raw = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`Lesson ${label}: missing front matter`);
  return { meta: parseYaml(match[1]), sections: splitSections(match[2], label) };
}

function checkStringLists(meta, label, keys) {
  // YAML turns an unquoted "label: text" list item into a mapping. Fail here,
  // at seed time, rather than when a learner opens the lesson.
  for (const key of keys) {
    if (!Array.isArray(meta[key]) || meta[key].some((item) => typeof item !== 'string')) {
      throw new Error(`Lesson ${label}: every entry of "${key}" must be a string (quote entries that contain ": ").`);
    }
  }
}

/**
 * Optional Spanish text of a lesson: lessons/<slug>.es.md, with the same four
 * sections and title, summary, objectives and assumptions in its front matter.
 * Code placeholders are expanded exactly as in the English file, so both
 * languages show the same tested code.
 */
function loadSpanish(contentRoot, slug, withExamples) {
  const path = join(contentRoot, 'lessons', `${slug}.es.md`);
  if (!existsSync(path)) return null;
  const { meta, sections } = readLessonFile(path, `${slug} (es)`);
  for (const key of ['title', 'summary', 'objectives', 'assumptions']) {
    if (meta[key] === undefined) throw new Error(`Lesson ${slug} (es): front matter is missing "${key}"`);
  }
  checkStringLists(meta, `${slug} (es)`, ['objectives', 'assumptions']);
  return {
    // Seeded lessons start at version 1, so the translation describes version 1.
    based_on_version: 1,
    title: meta.title,
    summary: meta.summary,
    objectives: meta.objectives,
    assumptions: meta.assumptions,
    concept: sections.concept,
    theory: sections.theory,
    code: withExamples(sections.code),
    example: sections.example,
  };
}

export function loadLesson(contentRoot, slug) {
  const { meta, sections } = readLessonFile(join(contentRoot, 'lessons', `${slug}.md`), slug);

  const withExamples = (markdown) =>
    markdown.replace(/^\{\{example:([a-z0-9_]+\.py)\}\}$/gm, (_, file) => {
      const code = readFileSync(join(contentRoot, 'examples', file), 'utf8').replace(/\r\n/g, '\n').trimEnd();
      return ['```python', code, '```'].join('\n');
    });

  for (const key of ['title', 'summary', 'level', 'estimated_minutes', 'license', 'objectives', 'assumptions', 'references']) {
    if (meta[key] === undefined) throw new Error(`Lesson ${slug}: front matter is missing "${key}"`);
  }

  checkStringLists(meta, slug, ['objectives', 'assumptions']);
  for (const ref of meta.references) {
    if (typeof ref?.id !== 'string' || typeof ref?.citation !== 'string') {
      throw new Error(`Lesson ${slug}: every reference needs a string "id" and "citation".`);
    }
  }

  const spanish = loadSpanish(contentRoot, slug, withExamples);

  return {
    slug,
    title: meta.title,
    summary: meta.summary,
    level: meta.level,
    estimatedMinutes: meta.estimated_minutes,
    widgetKey: meta.widget ?? null,
    license: meta.license,
    body: {
      objectives: meta.objectives,
      assumptions: meta.assumptions,
      concept: sections.concept,
      theory: sections.theory,
      code: withExamples(sections.code),
      example: sections.example,
      // Whether a citation was compared with its source is recorded later, by a
      // reviewer, in reference_checks. It is never part of the lesson itself.
      references: meta.references.map((ref) => ({
        id: ref.id,
        citation: ref.citation,
        doi: ref.doi ?? null,
        url: ref.url ?? null,
      })),
      ...(spanish ? { translations: { es: spanish } } : {}),
    },
  };
}

function splitSections(markdown, slug) {
  const result = {};
  let current = null;
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (line.startsWith('```')) fence = !fence;
    const heading = !fence && /^## (.+)$/.exec(line);
    if (heading) {
      current = SECTION_KEYS[heading[1].trim()];
      if (!current) throw new Error(`Lesson ${slug}: unexpected section "${heading[1]}"`);
      result[current] = [];
    } else if (current) {
      result[current].push(line);
    }
  }
  for (const key of Object.values(SECTION_KEYS)) {
    if (!result[key]) throw new Error(`Lesson ${slug}: missing section "${key}"`);
    result[key] = result[key].join('\n').trim();
  }
  return result;
}
