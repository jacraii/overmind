import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';
import { createClaude } from '../lib/agents/claude.mjs';
import { createServer } from '../server.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const until = async (check) => { for (let i = 0; i < 400; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error('Timed out'); };

test('pictures reach the agent once with labels, and what it makes shows in the chat', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), folder = path.join(dir, 'game'); fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, 'old.png'), PNG); fs.utimesSync(path.join(folder, 'old.png'), 1, 1);
  const store = new Store(dir), project = store.addProject('Game', folder), calls = [];
  const claude = { id: 'claude', name: 'Claude', connected: true, refresh: async () => true, run: async (c) => { calls.push(c); if (calls.length === 1) { fs.writeFileSync(path.join(folder, 'new.png'), PNG); fs.utimesSync(path.join(folder, 'new.png'), 5, 5); } fs.writeFileSync(path.join(folder, 'notes.txt'), 'x'); return { text: 'ok' }; } };
  const hub = new Hub(store, [claude]); let port;
  hub.hearing = { ready: () => true, hear: async (pcm) => `${pcm.length} bytes` };
  const server = createServer(hub, { port: () => port });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); port = server.address().port; t.after(() => server.close());
  const call = (method, url, headers = {}, body) => new Promise((resolve, reject) => { const req = http.request({ host: '127.0.0.1', port, method, path: url, headers: { host: `localhost:${port}`, connection: 'close', ...headers } }, (res) => { const d = []; res.on('data', (c) => d.push(c)); res.on('end', () => resolve({ code: res.statusCode, body: Buffer.concat(d), headers: res.headers })); }); req.on('error', reject); req.end(body); });
  const picture = { 'content-type': 'image/png' };
  const { id } = JSON.parse((await call('POST', '/api/picture', picture, PNG)).body);
  assert.deepEqual((await call('GET', `/sent/${id}`)).body, PNG);
  assert.equal((await call('POST', '/api/picture', picture, '<svg onload=alert(1)>')).code, 400);
  assert.equal((await call('POST', '/api/picture', { ...picture, origin: 'https://evil.example' }, PNG)).code, 403);
  assert.equal((await call('POST', '/api/picture', { 'content-type': 'text/plain' }, PNG)).code, 403);
  assert.equal((await call('GET', '/sent/..%2Fstate.json')).code, 404);

  hub.send(project.id, 'claude', 'fix this', { media: [{ id, name: 'bug.png' }, { id, name: 'clip.mp4', at: 1.25 }] });
  await until(() => project.rooms.claude.messages.length === 2 && !hub.running.size);
  assert.match(calls[0].prompt, /User: fix this \[Picture 1: bug\.png\] \[Picture 2: clip\.mp4, 1\.3 seconds in\]/);
  assert.deepEqual(calls[0].images.map((i) => [i.type, fs.existsSync(i.file)]), [['image/png', true], ['image/png', true]]);
  const reply = project.rooms.claude.messages[1]; assert.deepEqual(reply.made, ['new.png']);
  const made = `/made/${project.id}/claude/${reply.id}/`;
  assert.deepEqual((await call('GET', `${made}0`)).body, PNG);
  const part = await call('GET', `${made}0`, { range: 'bytes=0-3' }); assert.equal(part.code, 206); assert.deepEqual(part.body, PNG.subarray(0, 4));
  assert.equal((await call('GET', `${made}0`, { range: 'bytes=9999-' })).code, 416);
  assert.equal((await call('GET', `${made}1`)).code, 404); assert.equal((await call('GET', `/made/${project.id}/__proto__/x/0`)).code, 404);
  reply.made = ['../state.json', '../../x.png']; assert.equal((await call('GET', `${made}0`)).code, 404); assert.equal((await call('GET', `${made}1`)).code, 404);

  hub.send(project.id, 'claude', 'thanks'); await until(() => calls.length === 2 && !hub.running.size); assert.equal(calls[1].images.length, 0);
  hub.send(project.id, 'claude', '', { media: [{ id, name: 'x' }] }); await until(() => calls.length === 3 && !hub.running.size); assert.match(calls[2].prompt, /User: \[Picture 1: x\]/);
  assert.throws(() => hub.send(project.id, 'claude', 'x', { media: [{ id: '../state.json' }] }), /missing/);
  assert.throws(() => hub.send(project.id, 'claude', ''), /Type a message/);

  const loud = Buffer.alloc(8000); for (let i = 0; i < 8000; i += 2) loud.writeInt16LE(i % 4 ? 9000 : -9000, i);
  const hear = (b) => call('POST', '/api/hear', { 'content-type': 'application/octet-stream' }, b);
  assert.equal(JSON.parse((await hear(loud)).body).text, '8000 bytes'); assert.match(JSON.parse((await hear(Buffer.alloc(8000))).body).error, /didn't hear/);
});

test('Claude gets the picture itself, not just its name', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-')), 'a.png'); fs.writeFileSync(file, PNG); let sent;
  const query = ({ prompt }) => Object.assign((async function* () { sent = (await prompt[Symbol.asyncIterator]().next()).value.message.content; yield { type: 'result', session_id: 's', is_error: false, result: 'ok', usage: {} }; })(), { close() {}, usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => null });
  await createClaude({ query, program: null }).run({ prompt: 'look', images: [{ file, type: 'image/png', label: '[Picture 1: a.png]' }], cwd: process.cwd(), teammates: [], signal: new AbortController().signal, onText() {}, onActivity() {}, onFile() {} });
  assert.deepEqual(sent.map((b) => b.type), ['text', 'text', 'image']); assert.equal(sent[2].source.data, PNG.toString('base64'));
});
