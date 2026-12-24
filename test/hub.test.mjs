import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';
import { createPractice } from '../lib/agents/practice.mjs';

const until = async (check) => { for (let i = 0; i < 400; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('Timed out'); };
function fake(id, run) { const calls = []; return { id, name: id[0].toUpperCase() + id.slice(1), connected: true, calls, refresh: async () => true, run: async (ctx) => { calls.push(ctx); return run(ctx); } }; }
function setup(...agents) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-'));
  const store = new Store(dir);
  const project = store.addProject('Test', dir);
  return { dir, store, project, hub: new Hub(store, agents) };
}
const idle = (hub, p) => until(() => !hub.running.has(p.id) && !hub.queues.get(p.id)?.length);

test('everyone chat reaches all agents, one at a time, and later agents see earlier replies', async () => {
  let active = 0, most = 0;
  const work = (text) => async () => { most = Math.max(most, ++active); await new Promise((r) => setTimeout(r, 15)); active--; return { text }; };
  const claude = fake('claude', work('I made the menu')), astra = fake('astra', work('ok'));
  const { hub, project } = setup(claude, astra);
  hub.send(project.id, 'everyone', 'Build it');
  await idle(hub, project);
  assert.equal(most, 1);
  assert.match(astra.calls[0].prompt, /Claude: I made the menu/);
});

test('@name only reaches that agent, and email addresses are not mentions', async () => {
  const claude = fake('claude', async () => ({ text: 'a' })), astra = fake('astra', async () => ({ text: 'b' }));
  const { hub, project } = setup(claude, astra);
  hub.send(project.id, 'everyone', 'hey @astra mail me@claude.com');
  await idle(hub, project);
  assert.deepEqual([claude.calls.length, astra.calls.length], [0, 1]);
});

test('work in one agent\'s solo chat reaches the other agent without repeating it', async () => {
  const claude = fake('claude', async (c) => { c.onFile('menu.lua'); c.updateBoard({ add: [{ text: 'Menu built', status: 'done' }], decisions: ['Use blue'] }); return { text: 'Menu is ready' }; });
  const astra = fake('astra', async () => ({ text: 'ok' }));
  const { hub, project } = setup(claude, astra);
  hub.send(project.id, 'claude', 'make a menu'); await idle(hub, project);
  hub.send(project.id, 'astra', 'keep going'); await idle(hub, project);
  for (const part of [/Menu built/, /Use blue/, /changed menu\.lua/, /Menu is ready/]) assert.match(astra.calls[0].prompt, part);
});

test('agents can hand off, but not forever', async () => {
  const claude = fake('claude', async () => ({ text: '@astra your turn' })), astra = fake('astra', async () => ({ text: '@claude back to you' }));
  const { hub, project } = setup(claude, astra);
  hub.send(project.id, 'everyone', '@claude go'); await idle(hub, project);
  assert.equal(claude.calls.length + astra.calls.length, 5);
});

test('all three review buttons work, and changes need a note', async () => {
  const { hub, project } = setup(createPractice({ pace: 0 }));
  const pending = () => project.reviews.find((r) => r.status === 'pending');
  hub.send(project.id, 'practice', 'go'); await until(pending);
  assert.throws(() => hub.decide(project.id, pending().id, 'changes', ' '), /what you want changed/);
  const first = pending().id;
  hub.decide(project.id, first, 'changes', 'make it blue');
  await until(() => pending() && pending().id !== first);
  assert.match(pending().title, /version 2/);
  assert.throws(() => hub.decide(project.id, first, 'approve'), /already closed/);
  hub.decide(project.id, pending().id, 'approve'); await idle(hub, project);
  hub.send(project.id, 'practice', 'again'); await until(pending);
  hub.decide(project.id, pending().id, 'decline'); await idle(hub, project);
  assert.deepEqual(project.reviews.map((r) => r.status), ['changes', 'approved', 'declined']);
});

test('stop ends the turn, closes the review and clears the line', async () => {
  const { hub, project } = setup(createPractice({ pace: 0 }));
  hub.send(project.id, 'practice', 'one'); hub.send(project.id, 'practice', 'two');
  await until(() => project.reviews.length);
  hub.stop(project.id); await idle(hub, project);
  assert.equal(project.reviews.length, 1);
  assert.equal(project.reviews[0].status, 'expired');
  const last = project.rooms.practice.messages.at(-1);
  assert.equal(last.kind, 'notice');
  assert.equal(last.text, 'You stopped Practice bot.');
});

test('history survives a restart and a damaged file is kept', async () => {
  const { dir, hub, store, project } = setup(createPractice({ pace: 0 }));
  hub.send(project.id, 'practice', 'remember me'); await until(() => project.reviews.length);
  store.flush();
  const again = new Store(dir).state.projects[project.id];
  assert.equal(again.rooms.practice.messages[0].text, 'remember me');
  assert.equal(again.reviews[0].status, 'expired');
  hub.stop(project.id); await idle(hub, project); store.flush();
  fs.writeFileSync(path.join(dir, 'state.json'), '{broken');
  new Store(dir);
  assert.ok(fs.readdirSync(dir).some((f) => f.includes('damaged')));
});

test('messages sent in a row are each answered once, and a failed turn does not lose yours', async () => {
  let fail = false;
  const claude = fake('claude', async () => { await new Promise((r) => setTimeout(r, 15)); if (fail) throw new Error('offline'); return { text: 'ok' }; });
  const { hub, project } = setup(claude);
  for (const text of ['one', 'two', 'three']) hub.send(project.id, 'claude', text);
  await idle(hub, project);
  assert.deepEqual(claude.calls.map((c) => c.prompt.match(/User: \w+/g)), [['User: one'], ['User: two'], ['User: three']]);
  fail = true; hub.send(project.id, 'claude', 'four'); await idle(hub, project);
  fail = false; hub.send(project.id, 'claude', 'five'); await idle(hub, project);
  assert.deepEqual(claude.calls.at(-1).prompt.match(/User: \w+/g), ['User: four', 'User: five']);
});

test('a project waiting for you shows up from another project, and a missing folder is explained', async () => {
  const claude = fake('claude', async (c) => { await c.requestReview({ type: 'work', title: 'Look', detail: '' }); return { text: 'ok' }; });
  const { hub, store, project } = setup(claude);
  hub.send(project.id, 'claude', 'go'); await until(() => hub.pending.size);
  const other = store.addProject('Other', path.join(os.tmpdir(), 'cc-gone-folder')), view = hub.snapshot();
  assert.deepEqual(view.projects.map((p) => p.waiting), [true, false]); assert.equal(view.agents[0].status, 'busy');
  hub.send(other.id, 'claude', 'go'); await idle(hub, other);
  assert.match(other.rooms.claude.messages.at(-1).text, /folder is missing/);
  hub.stop(project.id); await idle(hub, project);
});
