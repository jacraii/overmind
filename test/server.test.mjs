import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { Hub } from '../lib/hub.mjs';
import { createServer } from '../server.mjs';
import { createPractice } from '../lib/agents/practice.mjs';

test('only this computer\'s own screen can use the app', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-'));
  const store = new Store(dir); const project = store.addProject('Test', dir);
  const hub = new Hub(store, [createPractice({ pace: 0 })]);
  let port; const server = createServer(hub, { port: () => port });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); port = server.address().port;
  t.after(() => server.close());
  const call = (method, url, headers = {}, body) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url, headers: { host: `localhost:${port}`, connection: 'close', ...headers } }, (res) => { let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ code: res.statusCode, body: d, headers: res.headers })); });
    req.on('error', reject); req.end(body);
  });
  const json = { 'content-type': 'application/json' };
  const change = JSON.stringify({ projectId: project.id, change: { add: [{ text: 'x' }] } });
  assert.equal((await call('GET', '/')).code, 200);
  assert.equal((await call('GET', '/saira.woff2')).code, 200);
  assert.equal((await call('GET', '/', { host: 'evil.example' })).code, 403);
  assert.equal((await call('GET', '/../data/state.json')).code, 404);
  assert.equal((await call('POST', '/api/board', { ...json, origin: 'https://evil.example' }, change)).code, 403);
  assert.equal((await call('POST', '/api/board', { 'content-type': 'text/plain' }, change)).code, 403);
  assert.equal(project.board.items.length, 0);
  assert.equal((await call('POST', '/api/board', { ...json, origin: `http://localhost:${port}` }, change)).code, 200);
  assert.equal(project.board.items.length, 1);
  assert.equal((await call('POST', '/api/project/add', json, JSON.stringify({ path: path.join(dir, 'missing') }))).code, 400);
  store.flush();
});
