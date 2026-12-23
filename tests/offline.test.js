// CLAUDE.md hard rule 6: the game must work with no internet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

// Everything a phone can load: client/ and the served parts of property-game/.
test('client/ and property-game/ contain no http:// or https:// URLs', () => {
  const property = ['ui', 'engine'].flatMap((d) => filesUnder(path.join(root, 'property-game', d)));
  for (const file of [...filesUnder(path.join(root, 'client')), ...property, path.join(root, 'property-game', 'config.js')]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /https?:\/\//i, `${path.relative(root, file)} has a remote URL`);
  }
});
