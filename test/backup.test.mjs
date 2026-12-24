import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Backup } from '../lib/backup.mjs';

test('place files are copied once per change, old copies are trimmed, and nothing else is touched', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')), game = path.join(root, 'game'), autosaves = path.join(root, 'auto'), to = path.join(root, 'out');
  for (const d of [game, autosaves]) fs.mkdirSync(d);
  const save = (dir, name, text, day) => { fs.writeFileSync(path.join(dir, name), text); const t = new Date(2026, 0, day); fs.utimesSync(path.join(dir, name), t, t); };
  const b = new Backup({ folders: () => [game], autosaves, to });
  save(autosaves, 'game_AutoRecovery_0.rbxl', 'r', 1);
  await b.run(); assert.equal(b.view().on, false); // no game yet, so other people's autosaves are left alone
  save(game, 'game.rbxl', 'one', 1); save(game, 'game.rbxl.lock', 'x', 1); save(game, 'notes.txt', 'x', 1);
  await b.run(); await b.run();
  assert.deepEqual(fs.readdirSync(to).sort(), ['game 2026-01-01 00-00-00.rbxl', 'game_AutoRecovery_0 2026-01-01 00-00-00.rbxl']);
  save(game, 'game.rbxl', 'one', 2); await b.run(); assert.equal(fs.readdirSync(to).length, 2); // same content, new date
  fs.writeFileSync(path.join(to, 'game my own copy.rbxl'), 'mine');
  for (let d = 1; d <= 40; d++) { save(game, 'game.rbxl', `v${d}`, d + 2); await b.run(); }
  const left = fs.readdirSync(to); assert.equal(left.filter((f) => /^game 2026/.test(f)).length, 30); assert.ok(left.includes('game my own copy.rbxl'));
  assert.equal(fs.readFileSync(path.join(to, left.filter((f) => /^game 2026/.test(f)).sort().at(-1)), 'utf8'), 'v40');
  fs.writeFileSync(path.join(game, 'game.rbxl'), 'half'); await b.run(); assert.equal(fs.readdirSync(to).length, left.length); // too fresh
  fs.renameSync(game, `${game}2`); await b.run(); assert.match(b.view().error, /missing/);
  fs.rmSync(root, { recursive: true });
});
