import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';
import { Keeper, folderName, newestChats } from '../lib/keep.mjs';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-')), site = path.join(root, 'site'), to = path.join(root, 'copies');
  fs.mkdirSync(site); const store = new Store(path.join(root, 'data')), project = store.addProject('My: site?', site);
  const keeper = new Keeper({ store, to }), copies = () => { const d = path.join(to, 'Projects', `My site ${project.id}`); return fs.existsSync(d) ? fs.readdirSync(d).sort().map((f) => path.join(d, f)) : []; };
  return { root, site, to, store, project, keeper, copies };
}

test('project files are copied once per change, without the folders that can be made again', async () => {
  const { root, site, keeper, copies, to, store } = setup();
  fs.mkdirSync(path.join(site, 'css')); fs.mkdirSync(path.join(site, 'node_modules'));
  for (const [f, t] of [['index.html', 'one'], ['css/a.css', 'red'], ['node_modules/x.js', 'x'], ['game.rbxl', 'x']]) fs.writeFileSync(path.join(site, f), t);
  await keeper.run(); await keeper.run(); assert.equal(copies().length, 1);
  assert.deepEqual(fs.readdirSync(copies()[0]).sort(), ['css', 'index.html']);
  await new Keeper({ store, to }).run(); assert.equal(copies().length, 1, 'a restart does not copy the same files again');
  fs.writeFileSync(path.join(site, 'index.html'), 'two!'); await keeper.run();
  assert.deepEqual(copies().map((c) => fs.readFileSync(path.join(c, 'index.html'), 'utf8')), ['one', 'two!']);
  for (let i = 0; i < 20; i++) { fs.writeFileSync(path.join(site, 'index.html'), 'x'.repeat(i + 9)); await keeper.run(); }
  assert.equal(copies().length, 15); assert.equal(fs.readFileSync(path.join(copies().at(-1), 'index.html'), 'utf8').length, 28);
  fs.renameSync(site, `${site}2`); await keeper.run(); assert.match(keeper.view().error, /missing/); assert.equal(copies().length, 15);
  fs.renameSync(`${site}2`, site); await keeper.run(); assert.equal(keeper.view().error, null);
  fs.writeFileSync(path.join(site, 'big.bin'), ''); for (let i = 0; i < 4; i++) { const f = fs.openSync(path.join(site, `b${i}`), 'w'); fs.ftruncateSync(f, 19 * 2 ** 20); fs.closeSync(f); }
  await keeper.run(); assert.match(keeper.view().error, /too big/);
  fs.rmSync(root, { recursive: true });
});

test('the version from before an approved change is always kept', async () => {
  const { root, site, store, project, keeper, copies } = setup(), file = path.join(site, 'index.html');
  const agent = { id: 'claude', name: 'Claude', connected: true, refresh: async () => true, run: async (c) => { const a = await c.requestReview({ type: 'permission', title: 'Write', detail: '' }); if (a.decision === 'approve') fs.writeFileSync(file, 'new'); return { text: 'ok' }; } };
  const hub = new Hub(store, [agent]); hub.keeper = keeper; fs.writeFileSync(file, 'old');
  hub.send(project.id, 'claude', 'go');
  const until = async (ok) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(ok()); };
  await until(() => project.reviews.length); hub.decide(project.id, project.reviews[0].id, 'approve'); await until(() => !hub.running.size);
  assert.equal(fs.readFileSync(file, 'utf8'), 'new'); assert.equal(fs.readFileSync(path.join(copies()[0], 'index.html'), 'utf8'), 'old');
  store.flush(); fs.rmSync(root, { recursive: true });
});

test('chats come back after a damaged or missing file, and old messages are never deleted', async () => {
  const { root, to, store, project, keeper } = setup(), dir = path.dirname(store.file), open = () => new Store(dir, { recover: () => newestChats(to) });
  for (let i = 1; i <= 503; i++) store.addMessage(project, 'everyone', 'user', `note ${i}`);
  await keeper.run(); store.flush();
  assert.deepEqual(fs.readFileSync(path.join(dir, 'older', `${project.id} everyone.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l).text), ['note 1', 'note 2', 'note 3']);
  fs.writeFileSync(path.join(to, 'Chats', '2099-01-01 00-00-00-000.json'), '{half');
  for (const harm of [() => fs.writeFileSync(store.file, '{broken'), () => fs.rmSync(store.file, { force: true })]) { harm(); assert.equal(open().state.projects[project.id].rooms.everyone.messages.at(-1).text, 'note 503'); }
  fs.rmSync(root, { recursive: true });
});

test('a removed project keeps its files, and its chats return with the folder', () => {
  const { root, site, store, project } = setup(), hub = new Hub(store, []);
  store.addMessage(project, 'everyone', 'user', 'hi'); hub.removeProject(project.id);
  assert.equal(hub.snapshot().project, undefined); assert.ok(fs.existsSync(site));
  assert.equal(store.addProject('x', site.toUpperCase()).rooms.everyone.messages[0].text, 'hi');
  store.flush(); fs.rmSync(root, { recursive: true });
});

test('folder names are always safe', () => {
  assert.deepEqual(['My game', '../../x', 'a/b\\c', '...', 'con', 'site. ', 'Сайт'].map(folderName), ['My game', 'x', 'a b c', '', 'con project', 'site', 'Сайт']);
});
