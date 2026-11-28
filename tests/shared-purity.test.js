// CLAUDE.md hard rules 3 and 4: shared/ is pure and runs unchanged in Node and Safari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sharedDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared');
const files = fs.readdirSync(sharedDir, { recursive: true }).filter((f) => f.endsWith('.js'));

test('shared/ has at least one module', () => assert.ok(files.length > 0));

for (const f of files) {
  const text = fs.readFileSync(path.join(sharedDir, f), 'utf8');
  test(`shared/${f}: imports are relative and end in .js`, () => {
    for (const m of text.matchAll(/(?:import|export)[^'"]*from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1] || m[2];
      assert.match(spec, /^\.{1,2}\/.*\.js$/, `bad import "${spec}"`);
    }
  });
  test(`shared/${f}: no Math.random, Date, timers, network, or DOM`, () => {
    const code = text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const bad of [/Math\.random/, /\bDate\b/, /\bset(Timeout|Interval)\b/, /\bfetch\(/, /\bWebSocket\b/, /\bdocument\b/, /\bwindow\b/, /\bprocess\b/, /\brequire\(/]) {
      assert.doesNotMatch(code, bad, `uses ${bad}`);
    }
  });
}
