// Loads lesson sources from content/learning into the structured body stored
// in lesson_versions.body. The shape is validated again by the web app with
// the schema in packages/domain/src/lesson.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

const SECTION_KEYS = { Concept: 'concept', Theory: 'theory', Code: 'code', Example: 'example' };

export function loadLesson(contentRoot, slug) {
  const raw = readFileSync(join(contentRoot, 'lessons', `${slug}.md`), 'utf8').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`Lesson ${slug}: missing front matter`);
  const meta = parseYaml(match[1]);
  const sections = splitSections(match[2], slug);

  const withExamples = (markdown) =>
    markdown.replace(/^\{\{example:([a-z0-9_]+\.py)\}\}$/gm, (_, file) => {
      const code = readFileSync(join(contentRoot, 'examples', file), 'utf8').replace(/\r\n/g, '\n').trimEnd();
      return ['```python', code, '```'].join('\n');
    });

  for (const key of ['title', 'summary', 'level', 'estimated_minutes', 'license', 'objectives', 'assumptions', 'references']) {
    if (meta[key] === undefined) throw new Error(`Lesson ${slug}: front matter is missing "${key}"`);
  }

  // YAML turns an unquoted "label: text" list item into a mapping. Fail here,
  // at seed time, rather than when a learner opens the lesson.
  for (const key of ['objectives', 'assumptions']) {
    if (!Array.isArray(meta[key]) || meta[key].some((item) => typeof item !== 'string')) {
      throw new Error(`Lesson ${slug}: every entry of "${key}" must be a string (quote entries that contain ": ").`);
    }
  }
  for (const ref of meta.references) {
    if (typeof ref?.id !== 'string' || typeof ref?.citation !== 'string') {
      throw new Error(`Lesson ${slug}: every reference needs a string "id" and "citation".`);
    }
  }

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
      // No reference in the seed has been checked against its source by a
      // person. The UI shows this status next to every reference.
      references: meta.references.map((ref) => ({
        id: ref.id,
        citation: ref.citation,
        doi: ref.doi ?? null,
        url: ref.url ?? null,
        verification: 'unverified',
      })),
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
