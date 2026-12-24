// Signing in, with stand-ins for the real programs. No account and no browser page is used.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createClaude } from '../lib/agents/claude.mjs';
import { createCodex } from '../lib/agents/codex.mjs';
import { signInPage } from '../lib/open.mjs';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';

const until = async (check) => { for (let i = 0; i < 200; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 40)); } throw new Error('It never happened'); };
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sign-'));

test('only the makers\' own pages can be opened', () => {
  assert.equal(signInPage('visit: https://claude.ai/oauth/authorize?a=1&b=2 now'), 'https://claude.ai/oauth/authorize?a=1&b=2');
  assert.ok(signInPage('https://auth.openai.com/oauth/authorize?x=1'));
  for (const bad of ['http://claude.ai/', 'https://claude.ai.evil.example/', 'https://evilclaude.ai/', 'https://claude.ai:99/', 'https://claude.ai@evil.example/', 'nothing']) assert.equal(signInPage(bad), null);
});

test('Claude shows its page, takes the code, and reports how it went', async () => {
  const fake = `process.stdout.write('visit:\\nhttps://claude.ai/oauth/authorize?x=1\\n');process.stdin.on('data',(d)=>process.exit(String(d).trim()==='good-code'?0:1))`;
  let given = 0;
  const claude = createClaude({ program: 'x', login: () => { given += 1; return spawn(process.execPath, ['-e', fake], { stdio: ['pipe', 'pipe', 'pipe'] }); } });
  let ok = false; claude.refresh = async () => (claude.connected = ok);
  const hub = new Hub(new Store(temp()), [claude]);
  await assert.rejects(hub.signIn('claude', 'good-code'), /Press Sign in first/);
  await hub.signIn('claude'); await until(() => claude.signing?.url);
  assert.equal(hub.snapshot().agents[0].signing.url, 'https://claude.ai/oauth/authorize?x=1');
  await assert.rejects(hub.signIn('claude', 'bad code\nrm'), /doesn't look like/);
  await hub.signIn('claude', 'wrong-code'); await until(() => claude.signing?.error);
  await hub.signIn('claude'); await until(() => claude.signing?.url);
  ok = true; await hub.signIn('claude', 'good-code'); await until(() => claude.connected);
  assert.equal(claude.signing, null); assert.equal(given, 2);
  await hub.signIn('claude'); hub.stopSignIn('claude'); assert.equal(claude.signing, null);
});

test('Astra opens the page Codex gives and connects when Codex says it is done', async () => {
  const dir = temp(), script = path.join(dir, 'codex.mjs');
  fs.writeFileSync(script, `import fs from 'node:fs';import {createInterface} from 'node:readline';
if (process.argv[2] === 'login') { if (fs.existsSync(process.env.CODEX_HOME + '/ok')) console.log('Logged in using ChatGPT'); else process.exit(1); }
else createInterface({ input: process.stdin }).on('line', (l) => { const m = JSON.parse(l), say = (x) => console.log(JSON.stringify(x));
  if (m.method === 'initialize') say({ id: m.id, result: {} });
  if (m.method === 'account/login/start') { say({ id: m.id, result: { type: 'chatgpt', loginId: 'a', authUrl: 'https://auth.openai.com/oauth/authorize?x=1' } });
    const go = setInterval(() => { for (const n of ['ok', 'no']) if (fs.existsSync(process.env.CODEX_HOME + '/' + n)) { clearInterval(go); say({ method: 'account/login/completed', params: { loginId: 'a', success: n === 'ok', error: n === 'ok' ? null : 'It was refused.' } }); } }, 30); }
}).on('close', () => process.exit());`);
  const opened = [], codex = createCodex({ program: process.execPath, first: [script], home: dir, open: (url) => opened.push(url) });
  await codex.signIn(); assert.deepEqual(opened, ['https://auth.openai.com/oauth/authorize?x=1']); assert.equal(codex.signing.url, opened[0]);
  fs.writeFileSync(path.join(dir, 'no'), ''); await until(() => codex.signing?.error); assert.equal(codex.signing.error, 'It was refused.'); fs.rmSync(path.join(dir, 'no'));
  await codex.signIn(); fs.writeFileSync(path.join(dir, 'ok'), ''); await until(() => codex.connected && !codex.signing);
  await codex.signIn(); codex.stopSignIn(); assert.equal(codex.signing, null);
});

test('the real Codex hands over a page at OpenAI, and stopping cleans up', async (t) => {
  const opened = [], codex = createCodex({ home: temp(), open: (url) => opened.push(new URL(url).hostname) });
  t.after(() => codex.stopSignIn());
  await codex.signIn();
  assert.deepEqual(opened, ['auth.openai.com']); assert.equal(codex.connected, false);
});

test('a ping works in any chat, by other names, and for everyone', () => {
  const fake = (id, more) => ({ id, name: id, connected: true, run: () => new Promise(() => {}), ...more });
  const hub = new Hub(new Store(temp()), [fake('claude'), fake('astra')]);
  assert.deepEqual(hub.route('claude', 'hello'), ['claude']);
  assert.deepEqual(hub.route('claude', '@astra look'), ['astra']);
  assert.deepEqual(hub.route('claude', '@ChatGPT and @claude'), ['astra', 'claude']);
  assert.deepEqual(hub.route('claude', 'hey @all'), ['claude', 'astra']);
  assert.deepEqual(hub.route('claude', 'mail me@all.com'), ['claude']);
  assert.deepEqual(hub.route('everyone', '@codex go'), ['astra']);
  for (const a of hub.agents.values()) a.connected = false;
  assert.deepEqual(hub.route('everyone', 'hi'), ['claude', 'astra'], 'with nobody signed in, each one says so');
});
