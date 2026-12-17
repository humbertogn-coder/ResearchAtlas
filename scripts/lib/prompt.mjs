// Terminal questions for the maintenance commands (scripts/user.mjs and
// friends). On a terminal, hidden answers are never echoed; when input is piped
// (automated checks) answers are read line by line.
import { createInterface } from 'node:readline/promises';
import { adminConnection, isLocalHost } from './env.mjs';

export class Cancelled extends Error {}

/**
 * Asks questions on a terminal; reads answers line by line when input is piped
 * (used by automated checks). A hidden question never echoes on a terminal.
 */
export class Prompter {
  constructor() {
    this.interactive = Boolean(process.stdin.isTTY);
    this.lines = null;
  }

  async pipedLine(question) {
    if (this.lines === null) {
      const chunks = [];
      for await (const chunk of process.stdin) chunks.push(chunk);
      this.lines = Buffer.concat(chunks).toString('utf8').split(/\r?\n/);
    }
    process.stdout.write(`${question}\n`);
    if (this.lines.length === 0) throw new Cancelled('Input ended before every question was answered.');
    return this.lines.shift();
  }

  async ask(question, fallback = '') {
    const label = fallback ? `${question} [${fallback}]: ` : `${question}: `;
    let answer;
    if (!this.interactive) answer = await this.pipedLine(label);
    else {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      // Nothing is written before the final confirmation, so Ctrl+C can simply leave.
      rl.on('SIGINT', () => {
        rl.close();
        process.stdout.write('\nCancelled. Nothing was changed.\n');
        process.exit(130);
      });
      try {
        answer = await rl.question(label);
      } catch {
        throw new Cancelled('Cancelled.');
      } finally {
        rl.close();
      }
    }
    return answer.trim() || fallback;
  }

  async askHidden(question) {
    if (!this.interactive) return this.pipedLine(`${question}: `);
    const stdin = process.stdin;
    process.stdout.write(`${question}: `);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    return new Promise((resolve, reject) => {
      let value = [];
      const finish = (callback) => {
        stdin.off('data', onData);
        stdin.setRawMode(false);
        stdin.pause();
        process.stdout.write('\n');
        callback();
      };
      const onData = (chunk) => {
        for (const ch of Array.from(chunk)) {
          if (ch === '\r' || ch === '\n') return finish(() => resolve(value.join('')));
          if (ch === '\u0003' || ch === '\u001b') return finish(() => reject(new Cancelled('Cancelled. Nothing was changed.')));
          if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
          else if (ch >= ' ') value.push(ch);
        }
      };
      stdin.on('data', onData);
    });
  }

  async confirm(question, defaultYes) {
    const answer = (await this.ask(`${question} (${defaultYes ? 'Y/n' : 'y/N'})`)).toLowerCase();
    if (!answer) return defaultYes;
    return ['y', 'yes', 's', 'si', 'sí'].includes(answer);
  }
}

/** Ask until `check` accepts the answer; `check` returns { ok, value } or { ok: false, error }. */
export async function askValid(prompter, question, fallback, check) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const result = check(await prompter.ask(question, fallback));
    if (result.ok) return result.value;
    console.log(`  ${result.error}`);
  }
  throw new Cancelled('Too many invalid answers.');
}

/** Local and private-demo databases only (the same rule as the demo seed). */
export function assertLocalDatabase(what) {
  const { host } = adminConnection();
  if (process.env.NODE_ENV === 'production') throw new Error(`Refusing to ${what}: NODE_ENV is "production".`);
  if (!isLocalHost(host) && process.env.ATLAS_ALLOW_REMOTE_DEMO !== 'true') {
    throw new Error(`Refusing to ${what} on non-local host "${host}". These commands are for local and private-demo databases.`);
  }
}
