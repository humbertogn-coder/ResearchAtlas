#!/usr/bin/env node
// Creates .env from .env.example, replacing __GENERATE__ markers with random
// values. Never overwrites an existing .env.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './lib/env.mjs';

const target = join(repoRoot, '.env');
if (existsSync(target)) {
  console.log('.env already exists; leaving it untouched.');
  process.exit(0);
}

const template = readFileSync(join(repoRoot, '.env.example'), 'utf8');
const generated = template
  .split(/\r?\n/)
  .map((line) => (line.endsWith('=__GENERATE__') ? line.replace('__GENERATE__', randomBytes(24).toString('base64url')) : line))
  .join('\n');

writeFileSync(target, generated, { mode: 0o600 });
console.log('Created .env with freshly generated local secrets.');
console.log('The password of the synthetic demo accounts is the value of DEMO_USER_PASSWORD in .env.');
