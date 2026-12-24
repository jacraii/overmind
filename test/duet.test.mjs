import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';
import { Duet, tasksRepo } from '../lib/duet.mjs';

const until = async (check) => { for (let i = 0; i < 400; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('Timed out'); };
const issue = (number, title, more = {}) => ({ number, title, body: 'Red bar at the top', createdAt: '2026-12-23T10:00:00Z', author: { login: 'me', __typename: 'User' }, labels: { nodes: [] }, ...more });
function setup(run = async () => ({ text: 'Made it' }), agentMore = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), store = new Store(dir), project = store.addProject('Game', dir);
  const claude = { id: 'claude', name: 'Claude', connected: true, refresh: async () => true, run, ...agentMore }, hub = new Hub(store, [claude]);
  const github = { isPrivate: true, issues: [], comments: [], closed: [], down: false };
  const gh = async (args) => {
    if (github.down) throw Object.assign(new Error('x'), { said: 'no network' });
    if (args[1] === 'graphql') return JSON.stringify({ data: { repository: { isPrivate: github.isPrivate, issues: { totalCount: github.issues.length, nodes: github.issues } } } });
    if (args.includes('PATCH')) { const n = Number(args[3].split('/').at(-1)); github.closed.push(n); github.issues = github.issues.filter((i) => i.number !== n); return '{}'; }
    github.comments.push([Number(args[1].split('/')[4]), args[3].slice(5)]); return '{}';
  };
  return { dir, store, project, hub, github, duet: new Duet(hub, { repo: 'me/app', gh }) };
}

test('a Duet task waits for Start, then the result goes back to GitHub', async () => {
  const asks = [];
  const { dir, project, hub, github, duet } = setup(async (ctx) => { asks.push(ctx.prompt); ctx.onFile('bar.lua'); await ctx.requestReview({ type: 'edit', title: 'Change bar.lua', detail: 'x' }); return { text: `Saved in ${path.join(dir, 'bar.lua')} for @someone` }; });
  github.issues = [issue(4, 'Duet: add a boss health bar'), issue(5, 'A normal bug')];
  await duet.sync(); assert.equal(duet.view().tasks.length, 0, 'off until turned on');
  await duet.act({ action: 'on' });
  assert.deepEqual(duet.view().tasks.map((t) => [t.number, t.title, t.status]), [[4, 'add a boss health bar', 'new']]);
  assert.equal(asks.length, 0, 'nothing starts by itself');
  await duet.act({ action: 'start', number: 4, agentId: 'claude', projectId: project.id });
  await until(() => hub.pending.size); assert.match(asks[0], /Red bar at the top/);
  assert.equal(project.board.items[0].status, 'doing');
  await assert.rejects(duet.act({ action: 'start', number: 4, agentId: 'claude', projectId: project.id }), /already/);
  hub.decide(project.id, [...hub.pending.keys()][0], 'approve');
  await until(() => github.comments.length === 3);
  assert.match(github.comments[1][1], /waiting for an answer.*bar\.lua/);
  assert.match(github.comments[2][1], /finished[\s\S]*the project folder[\s\S]*Files changed: bar\.lua/);
  assert.ok(!github.comments[2][1].includes(dir)); assert.ok(!github.comments[2][1].includes('@someone'));
  assert.equal(duet.view().tasks[0].status, 'finished'); assert.deepEqual(github.closed, []);
  await duet.act({ action: 'done', number: 4 }); await until(() => github.closed.length);
  assert.equal(project.board.items[0].status, 'done');
});

test('strangers are ignored and a public repo pauses everything', async () => {
  const { github, duet } = setup();
  github.issues = [issue(1, 'Duet: from a stranger', { author: { login: 'other', __typename: 'User' } }), issue(2, 'From the app', { author: { login: 'claude', __typename: 'Bot' }, labels: { nodes: [{ name: 'duet' }] } })];
  await duet.act({ action: 'on' }); assert.deepEqual(duet.view().tasks.map((t) => t.number), [2]);
  github.isPrivate = false; github.issues.push(issue(3, 'Duet: later')); await duet.sync();
  assert.match(duet.view().error, /public/); assert.equal(duet.view().tasks.length, 1); assert.equal(github.comments.length, 0);
});

test('results wait for the internet, practice runs never count as done, and a stop is reported', async () => {
  const a = setup(async () => ({ text: 'pretend' }), { practice: true });
  a.github.issues = [issue(7, 'duet: try it')]; await a.duet.act({ action: 'on' });
  a.github.down = true; await a.duet.act({ action: 'start', number: 7, agentId: 'claude', projectId: a.project.id });
  await until(() => a.duet.view().tasks[0].status === 'new'); await a.duet.busy; assert.match(a.duet.view().error, /reach GitHub/);
  a.github.down = false; await a.duet.sync(); await until(() => a.github.comments.length === 2);
  assert.match(a.github.comments[1][1], /No real work was done/);
  assert.equal(a.project.board.items[0].status, 'next');
  a.github.issues = []; await a.duet.sync();
  assert.equal(a.project.board.items[0].status, 'done', 'closed on GitHub means done here');
  const b = setup((ctx) => new Promise((_, no) => ctx.signal.addEventListener('abort', () => no(new Error('stopped')))));
  b.github.issues = [issue(8, 'Duet: one'), issue(9, 'Duet: two')]; await b.duet.act({ action: 'on' });
  for (const number of [8, 9]) await b.duet.act({ action: 'start', number, agentId: 'claude', projectId: b.project.id });
  b.hub.stop(b.project.id); await until(() => b.duet.view().tasks.every((t) => t.status === 'new' && /Stopped/.test(t.note)));
});

test('tasks live in their own repo, and changing repo starts a clean list', async () => {
  assert.equal(tasksRepo('me/app'), 'me/app-tasks'); assert.equal(tasksRepo(null), null);
  const { hub, github, duet } = setup();
  github.issues = [issue(1, 'Duet: old')]; await duet.act({ action: 'on' }); duet.data.tasks[0].status = 'done';
  const asked = [], gh = async (args) => { asked.push(args.join(' ')); return JSON.stringify({ data: { repository: { isPrivate: true, issues: { totalCount: 1, nodes: [issue(1, 'Duet: new')] } } } }); };
  const moved = new Duet(hub, { repo: 'me/app-tasks', gh }); await moved.sync();
  assert.deepEqual(moved.view().tasks.map((t) => [t.title, t.status]), [['new', 'new']]); assert.match(asked[0], /name=app-tasks/);
  const missing = new Duet(hub, { repo: 'me/gone-tasks', gh: async () => { throw Object.assign(new Error('x'), { said: "Could not resolve to a Repository with the name 'me/gone-tasks'." }); } });
  await missing.sync(); assert.match(missing.view().error, /Make a private GitHub repo called me\/gone-tasks/);
});
