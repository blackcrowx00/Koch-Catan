// Random-bot simulator: npm run simulate [-- --games 1000 --seed 1 --players 3,4 --modules family]
// Prints failing seeds; exits 1 if any game got stuck. Replay one with --games 1 --seed <seed>.
import { runGame } from './sim/run.js';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
}

const games = Number(arg('games', 1000));
const firstSeed = Number(arg('seed', 1));
const playerCounts = String(arg('players', '3,4')).split(',').map(Number);
const modules = arg('modules', '') ? String(arg('modules')).split(',') : [];
const maxTurns = Number(arg('max-turns', 500));
const board = String(arg('board', 'base'));

const started = performance.now();
let configs = 0;
let failed = 0;
for (const players of playerCounts) {
  configs += 1;
  const results = [];
  for (let i = 0; i < games; i++) results.push(runGame(firstSeed + i, { players, rules: { modules }, board, maxTurns }));
  const bad = results.filter((r) => !r.ok);
  const ok = results.filter((r) => r.ok);
  const turns = ok.map((r) => r.turns).sort((a, b) => a - b);
  const avg = turns.length ? (turns.reduce((a, b) => a + b, 0) / turns.length).toFixed(1) : '-';
  console.log(`${players} players${modules.length ? ` [${modules.join(',')}]` : ''}${board !== 'base' ? ` (${board} board)` : ''}: ${games} games, ${ok.length} finished, ${bad.length} stuck; turns avg ${avg}, max ${turns.at(-1) ?? '-'}`);
  for (const r of bad.slice(0, 20)) console.log(`  STUCK seed ${r.seed} (${players} players): ${r.reason}`);
  if (bad.length > 20) console.log(`  ...and ${bad.length - 20} more`);
  failed += bad.length;
}
console.log(`${failed} stuck in total. ${((performance.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
