// Saves: saves/state.json (session + game), written atomically after every change
// (temp file, then rename), plus the last N game snapshots in saves/snapshots/ for undo.
import fs from 'node:fs';
import path from 'node:path';

export const SAVE_SCHEMA = 1;

function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, JSON.stringify(data));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function createStore(dir, { keep = 20 } = {}) {
  const stateFile = path.join(dir, 'state.json');
  const snapDir = path.join(dir, 'snapshots');
  fs.mkdirSync(snapDir, { recursive: true });
  // Leftover temp files from a crash mid-write are never the real save.
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.tmp')) fs.rmSync(path.join(dir, f), { force: true });

  const snapFile = (version) => path.join(snapDir, `${String(version).padStart(8, '0')}.json`);

  return {
    dir,
    save(data) {
      writeAtomic(stateFile, { schemaVersion: SAVE_SCHEMA, savedAt: Date.now(), ...data });
    },
    load() {
      const data = readJson(stateFile);
      if (!data || data.schemaVersion !== SAVE_SCHEMA) return null;
      return data;
    },
    /** Snapshot a game state; keep only the newest `keep`. */
    snapshot(game) {
      writeAtomic(snapFile(game.version), { savedAt: Date.now(), game });
      const files = this.snapshotFiles();
      for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.rmSync(path.join(snapDir, f), { force: true });
    },
    snapshotFiles() {
      return fs.readdirSync(snapDir).filter((f) => /^\d+\.json$/.test(f)).sort();
    },
    /** [{ version, savedAt }] oldest first. */
    listSnapshots() {
      return this.snapshotFiles().map((f) => {
        const data = readJson(path.join(snapDir, f));
        return data && { version: data.game.version, savedAt: data.savedAt, phase: data.game.phase, turn: data.game.turn && typeof data.game.turn === 'object' ? data.game.turn.number : data.game.round };
      }).filter(Boolean);
    },
    loadSnapshot(version) {
      const data = readJson(snapFile(version));
      return data ? data.game : null;
    },
    dropSnapshot(version) {
      fs.rmSync(snapFile(version), { force: true });
    },
    clearSnapshots() {
      for (const f of this.snapshotFiles()) fs.rmSync(path.join(snapDir, f), { force: true });
    },
  };
}
