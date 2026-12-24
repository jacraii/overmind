// Runs the real Codex program against a pretend AI on this computer. No account, no internet, no usage.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCodex, codexEnv, codexProgram, limitsFrom } from '../lib/agents/codex.mjs';

const USAGE = { input_tokens: 100, input_tokens_details: { cached_tokens: 40 }, output_tokens: 7, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 107 };
const message = (text) => ({ type: 'message', role: 'assistant', id: `m${Math.random()}`, content: [{ type: 'output_text', text }] });
const use = (name, args) => ({ type: 'function_call', id: `f${Math.random()}`, call_id: `c${Math.random()}`, name, arguments: JSON.stringify(args) });
async function setup(t, script) {
  const seen = [];
  const ai = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    if (!req.url.endsWith('/responses')) { res.writeHead(404); return res.end('{}'); }
    seen.push(JSON.parse(body));
    const step = script[seen.length - 1] ?? message('Done');
    if (step === 'hang') return;
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    for (const e of [{ type: 'response.created', response: { id: 'r' } }, { type: 'response.output_item.done', output_index: 0, item: step }, { type: 'response.completed', response: { id: 'r', usage: USAGE } }]) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    res.end();
  });
  await new Promise((r) => ai.listen(0, '127.0.0.1', r));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cx-')), cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cxp-'));
  t.after(() => { ai.closeAllConnections(); ai.close(); });
  const config = ['-c', 'model_provider="pretend"', '-c', 'model="pretend"', '-c', `model_providers.pretend={name="pretend",base_url="http://127.0.0.1:${ai.address().port}/v1",wire_api="responses"}`];
  const codex = createCodex({ home, config }), log = { text: '', activity: [], files: [], reviews: [], board: [] }, stop = new AbortController();
  const run = (answers = [], more = {}) => codex.run({ prompt: 'hi', cwd, teammates: ['claude'], signal: stop.signal, onText: (x) => (log.text += x), onActivity: (...a) => log.activity.push(a), onFile: (f) => log.files.push(f),
    updateBoard: (c) => { log.board.push(c); return 'the board'; }, requestReview: async (r) => { log.reviews.push(r); return answers.shift() ?? { decision: 'decline', note: '' }; }, ...more });
  return { codex, seen, log, run, cwd, home, stop };
}
const ok = { decision: 'approve', note: '' }, slow = { timeout: 40_000, skip: !codexProgram() && 'Codex is not installed' };
const patch = (name) => use('exec_command', { cmd: `apply_patch <<'EOF'\n*** Begin Patch\n*** Add File: ${name}\n+hello\n*** End Patch\nEOF` });
const heard = (s) => JSON.stringify(s.seen.at(-1).input);

test('Codex waits for Approve, reports the file and counts tokens once', slow, async (t) => {
  const s = await setup(t, [patch('made.txt')]);
  const r = await s.run([ok]);
  assert.equal(s.log.reviews[0].title, 'Write made.txt'); assert.match(s.log.reviews[0].detail, /hello/);
  assert.equal(fs.readFileSync(path.join(s.cwd, 'made.txt'), 'utf8'), 'hello\n'); assert.deepEqual(s.log.files, ['made.txt']);
  assert.equal(r.text, 'Done'); assert.deepEqual(r.usage, { input: 120, output: 14, cacheRead: 80, cacheWrite: 0 });
  // The next turn picks up the same chat and still has the board tools.
  const again = await s.run([], { resume: r.sessionId, prompt: 'more' });
  assert.equal(again.sessionId, r.sessionId); assert.match(heard(s), /made\.txt/); assert.deepEqual(again.usage, { input: 60, output: 7, cacheRead: 40, cacheWrite: 0 });
  assert.ok(s.seen.at(-1).tools.some((x) => x.name === 'update_board'));
});

test('Codex changes nothing without a yes, and hears the note', slow, async (t) => {
  const s = await setup(t, [patch('a.txt'), use('exec_command', { cmd: 'Set-Content b.txt hi' })]);
  await s.run([{ decision: 'changes', note: 'make it blue' }]);
  assert.equal(s.log.reviews.length, 2); assert.deepEqual(fs.readdirSync(s.cwd), []); assert.deepEqual(s.log.files, []);
  assert.match(heard(s), /make it blue/); assert.match(heard(s), /declined this/);
});

test('Codex looks around without asking, but only inside the project', slow, async (t) => {
  const s = await setup(t, [use('read_file', { path: 'in.txt' }), use('read_file', { path: '../../secret.txt' }), use('read_file', { path: os.homedir() }), use('search_files', { text: 'WORLD' }), use('update_board', { goal: 'Win', remove: ['x'] }), use('submit_for_review', { title: 'Look', summary: 'Done' })]);
  fs.writeFileSync(path.join(s.cwd, 'in.txt'), 'one\nhello world');
  await s.run([{ decision: 'approve', note: '' }]);
  assert.match(heard(s), /one\\\\nhello world|one\\nhello world/); assert.match(heard(s), /in\.txt:2: hello world/); assert.match(heard(s), /outside the project folder|was not found/);
  assert.deepEqual(s.log.board, [{ goal: 'Win', add: undefined, set: undefined, decisions: undefined }]);
  assert.deepEqual(s.log.reviews.map((r) => r.type), ['work']); assert.match(heard(s), /The user approved this/);
});

test('Codex can be stopped, and a lost chat starts fresh', slow, async (t) => {
  const s = await setup(t, [message('hello'), 'hang']);
  assert.equal((await s.run([], { resume: '01a2a5e8-dd90-7180-b01e-de1adf2c1dd8' })).text, 'hello');
  const going = s.run(); setTimeout(() => s.stop.abort(), 1500);
  await assert.rejects(going, /stopped/);
});

test('Codex remembers the chat after a stop', slow, async (t) => {
  const s = await setup(t, [message('first'), 'hang', message('third')]);
  const { sessionId } = await s.run();
  const going = s.run([], { resume: sessionId }); setTimeout(() => s.stop.abort(), 1500);
  await assert.rejects(going, /stopped/);
  const last = await s.run([], { resume: sessionId, signal: new AbortController().signal });
  assert.equal(last.sessionId, sessionId); assert.match(heard(s), /first/);
});

test('Codex is not connected until someone signs in, and keys and other logins never reach it', slow, async (t) => {
  const s = await setup(t, []);
  assert.equal(await s.codex.refresh(), false);
  assert.deepEqual(codexEnv('mine', { PATH: 'x', OPENAI_API_KEY: 'k', CODEX_API_KEY: 'k', CODEX_ACCESS_TOKEN: 'k', CODEX_HOME: 'theirs' }), { PATH: 'x', CODEX_HOME: 'mine' });
  assert.deepEqual(limitsFrom({ primary: { usedPercent: 12, windowDurationMins: 300, resetsAt: 1893456000 }, secondary: { usedPercent: 5, windowDurationMins: 10080, resetsAt: null } }), { fiveHour: { percent: 12, resetsAt: '2030-01-01T00:00:00.000Z' }, week: { percent: 5, resetsAt: null } });
  assert.equal(limitsFrom(null), null);
});

test('Codex gets the picture itself', slow, async (t) => {
  const s = await setup(t, [message('nice')]), file = path.join(s.home, 'a.png');
  fs.writeFileSync(file, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  await s.run([], { images: [{ file, type: 'image/png', label: '[Picture 1: a.png]' }] });
  assert.match(heard(s), /\[Picture 1: a\.png\]/); assert.match(heard(s), /"type":"input_image","image_url":"data:image\/png;base64/);
});
