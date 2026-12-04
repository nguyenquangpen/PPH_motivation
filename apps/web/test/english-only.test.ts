/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Phase 7: the UI is English. The only Vietnamese allowed in apps/web/src is Sócc's lines
 * (mascot/lines/*.json and the loader mascot/lines.ts), the name "Sócc", the stored system Goal name
 * "Việc chung", and mascot/events.ts, which parses the Vietnamese notification titles produced by the server.
 */
const SRC = join(__dirname, '..', 'src');
const EXEMPT = ['mascot/lines/', 'mascot/lines.ts', 'mascot/events.ts'];
const ALLOWED_WORDS = /Sócc|Việc chung/g;
// Vietnamese letters: đ/Đ and any letter carrying a Vietnamese tone/vowel mark (after NFD decomposition).
const VIET = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x323) + String.fromCharCode(0x31b) + 'đĐ]');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(e.name)) out.push(p);
  }
  return out;
}

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

describe('English-only UI', () => {
  it('has no Vietnamese text in apps/web/src outside the mascot lines', () => {
    const hits: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(SRC, file).replace(/\\/g, '/');
      if (EXEMPT.some((x) => rel.startsWith(x))) continue;
      stripComments(readFileSync(file, 'utf8')).replace(ALLOWED_WORDS, '').split('\n').forEach((line, i) => {
        if (VIET.test(line.normalize('NFD'))) hits.push(`${rel}:${i + 1}: ${line.trim().slice(0, 80)}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('index.html is English', () => {
    const html = readFileSync(join(SRC, '..', 'index.html'), 'utf8');
    expect(html).toMatch(/<html lang="en/);
    expect(VIET.test(html.normalize('NFD'))).toBe(false);
  });
});
