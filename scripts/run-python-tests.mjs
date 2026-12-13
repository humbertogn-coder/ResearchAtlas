#!/usr/bin/env node
// Runs the unit tests of the lesson code examples (standard library only).
// Picks whichever Python launcher exists: `python` (conda, Windows) or `python3`.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { repoRoot } from './lib/env.mjs';

const examples = join(repoRoot, 'content', 'learning', 'examples');
for (const python of ['python', 'python3']) {
  const probe = spawnSync(python, ['--version'], { stdio: 'ignore' });
  if (probe.status !== 0) continue;
  const result = spawnSync(python, ['-m', 'unittest', 'discover', '-s', examples, '-p', 'test_*.py'], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
console.error('Python 3 was not found on PATH. The lesson example tests need Python 3.9 or newer.');
process.exit(1);
