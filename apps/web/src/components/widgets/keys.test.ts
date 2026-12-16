import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lessonWidgetKeys, splitSectionParts } from '@research-atlas/domain';
import { figureKeys } from './keys';

const lessonsDir = join(__dirname, '..', '..', '..', '..', '..', 'content', 'learning', 'lessons');

describe('figure keys', () => {
  it('has no duplicates', () => {
    expect(new Set(figureKeys).size).toBe(figureKeys.length);
  });

  it('covers every key a curator can pick as the "Try it" example', () => {
    for (const key of lessonWidgetKeys) expect(figureKeys).toContain(key);
  });

  it('covers every figure placed in the demo lessons, in both languages', () => {
    const used = new Set<string>();
    for (const file of readdirSync(lessonsDir).filter((name) => name.endsWith('.md'))) {
      const text = readFileSync(join(lessonsDir, file), 'utf8');
      for (const part of splitSectionParts(text)) if (part.kind === 'widget') used.add(part.key);
      const frontMatterKey = /^widget:\s*(\S+)/m.exec(text)?.[1];
      if (frontMatterKey) used.add(frontMatterKey.replace(/['"]/g, ''));
    }
    expect(used.size).toBeGreaterThan(20);
    for (const key of used) expect(figureKeys as readonly string[]).toContain(key);
  });
});
