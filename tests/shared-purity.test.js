// CLAUDE.md hard rules 3 and 4: shared/ is pure and runs unchanged in Node and Safari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const under = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f));
const files = under('shared');

test('shared/ has at least one module', () => assert.ok(files.length > 0));

// Leadville-opoly's rules follow the same rule.
for (const f of [...files, ...under('property-game/engine'), 'property-game/config.js']) {
  const text = fs.readFileSync(path.join(root, f), 'utf8');
  test(`${f}: imports are relative and end in .js`, () => {
    for (const m of text.matchAll(/(?:import|export)[^'"]*from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1] || m[2];
      assert.match(spec, /^\.{1,2}\/.*\.js$/, `bad import "${spec}"`);
    }
  });
  test(`${f}: no Math.random, Date, timers, network, or DOM`, () => {
    const code = text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const bad of [/Math\.random/, /\bDate\b/, /\bset(Timeout|Interval)\b/, /\bfetch\(/, /\bWebSocket\b/, /\bdocument\b/, /\bwindow\b/, /\bprocess\b/, /\brequire\(/]) {
      assert.doesNotMatch(code, bad, `uses ${bad}`);
    }
  });
}
