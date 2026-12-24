import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { RESEARCH, createClaude, planOnlyEnv, publicPage, reviewFor } from '../lib/agents/claude.mjs';

function ctx(decision, extra = {}) {
  const log = { text: '', activity: [], files: [], reviews: [] };
  return { log, prompt: 'hi', cwd: process.cwd(), teammates: [], signal: new AbortController().signal,
    onText: (t) => (log.text += t), onActivity: (...a) => log.activity.push(a), onFile: (f) => log.files.push(f), updateBoard: () => 'board',
    requestReview: async (r) => { log.reviews.push(r); return decision; }, ...extra };
}
// Stands in for Claude Code: asks to edit a file, then finishes.
const pretend = (seen) => ({ options }) => {
  const file = path.join(options.cwd, 'game.lua');
  async function* run() {
    yield { type: 'system', session_id: 's1' };
    const input = { file_path: file, old_string: 'a', new_string: 'b' };
    yield { type: 'assistant', session_id: 's1', message: { content: [{ type: 'text', text: 'On it' }, { type: 'tool_use', id: 't1', name: 'Edit', input }] } };
    seen.permission = await options.canUseTool('Edit', input, {});
    seen.options = options;
    yield { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: seen.permission.behavior === 'deny' }] } };
    yield { type: 'result', session_id: 's1', is_error: false, result: 'done', total_cost_usd: 0.01, usage: { input_tokens: 5, output_tokens: 7, cache_read_input_tokens: 11, cache_creation_input_tokens: 13 } };
  }
  return Object.assign(run(), { close() { seen.closed = true; }, usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => ({ rate_limits: { five_hour: { utilization: 23, resets_at: '2030-01-01T00:00:00Z' }, seven_day: null } }) });
};

test('approved edits run, and real usage and limits come back', async () => {
  const seen = {}, c = ctx({ decision: 'approve', note: '' });
  const r = await createClaude({ query: pretend(seen), program: null }).run(c);
  assert.equal(seen.permission.behavior, 'allow');
  assert.deepEqual(c.log.files, ['game.lua']);
  assert.match(c.log.reviews[0].detail, /Remove:\na\n\nAdd:\nb/);
  assert.deepEqual(r.usage, { input: 5, output: 7, cacheRead: 11, cacheWrite: 13, costEstimate: 0.01 });
  assert.equal(r.limits.fiveHour.percent, 23);
  assert.equal(r.limits.week, null);
  assert.equal(r.sessionId, 's1');
  assert.ok(seen.closed);
});

test('a reply is charged for itself, not for the whole chat again', async () => {
  const cost = async (extra) => (await createClaude({ query: pretend({}), program: null }).run(ctx({ decision: 'approve' }, extra))).usage.costEstimate;
  assert.equal((await cost({ resume: 's1', spent: 0.004 })).toFixed(3), '0.006');
  assert.equal(await cost({ resume: 's1', spent: 0.5 }), 0.01); // the chat started counting again
  assert.equal(await cost({ resume: 's1' }), 0.01);
  assert.equal(await cost({ spent: 0.004 }), 0.01); // a new chat owes nothing
});

test('declined and change requests block the edit and pass the note on', async () => {
  for (const [decision, words] of [['decline', /declined.*Do not retry/s], ['changes', /wants changes.*make it blue/s]]) {
    const seen = {}, c = ctx({ decision, note: 'make it blue' });
    await createClaude({ query: pretend(seen), program: null }).run(c);
    assert.equal(seen.permission.behavior, 'deny');
    assert.match(seen.permission.message, words);
    assert.deepEqual(c.log.files, []);
  }
});

test('permissions are never skipped and API keys never reach Claude', async () => {
  const seen = {};
  await createClaude({ query: pretend(seen), program: null }).run(ctx({ decision: 'approve' }));
  assert.equal(seen.options.permissionMode, 'default');
  assert.deepEqual(seen.options.allowedTools, ['mcp__board__update_board']);
  assert.deepEqual(planOnlyEnv({ PATH: 'x', ANTHROPIC_API_KEY: 'k', ANTHROPIC_AUTH_TOKEN: 'k' }), { PATH: 'x' });
});

// Stands in for Claude Code during research: tries what it's told to, then hands in a report.
const digs = (seen, tries) => ({ prompt, options }) => {
  async function* run() {
    seen.options = options; seen.asked = (await prompt.next()).value.message.content; seen.answers = [];
    for (const [i, [name, input]] of tries.entries()) {
      yield { type: 'assistant', message: { content: [{ type: 'tool_use', id: `t${i}`, name, input }] } };
      const answer = await options.canUseTool(name, input, {}); seen.answers.push(answer);
      yield { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: `t${i}`, is_error: answer.behavior === 'deny' }] } };
    }
    yield { type: 'assistant', message: { content: [{ type: 'text', text: 'Now I will write it up.' }] } };
    yield { type: 'result', session_id: 'r1', is_error: false, result: 'The report', usage: { input_tokens: 1 }, modelUsage: { big: { inputTokens: 1, outputTokens: 2 }, small: { inputTokens: 40, outputTokens: 3, cacheReadInputTokens: 5 } } };
  }
  return Object.assign(run(), { close() {}, usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: async () => null });
};

test('research asks once, then only reaches the open web', async () => {
  const seen = {}, c = ctx({ decision: 'approve', note: '' }, { prompt: 'Why is the sky blue?', research: true, resume: 'old-chat' });
  const r = await createClaude({ query: digs(seen, [['WebSearch', { query: 'sky' }], ['WebFetch', { url: 'https://example.org/sky' }], ['Read', { file_path: 'secret.txt' }], ['mcp__claude_ai_Gmail__search_threads', {}], ['WebFetch', { url: 'http://localhost:4777/api/events' }]]), program: null }).run(c);
  assert.equal(c.log.reviews.length, 1);
  assert.match(c.log.reviews[0].title, /Why is the sky blue/);
  assert.deepEqual(seen.answers.map((a) => a.behavior), ['allow', 'allow', 'deny', 'deny', 'deny']);
  assert.deepEqual(seen.options.tools, ['WebSearch', 'WebFetch']);
  assert.deepEqual([seen.options.strictMcpConfig, seen.options.settingSources, seen.options.mcpServers, seen.options.resume], [true, [], undefined, undefined]);
  assert.equal(seen.asked, 'Why is the sky blue?');
  assert.deepEqual([r.usage.input, r.usage.output, r.usage.cacheRead], [41, 5, 5]); // page readers count too
  assert.deepEqual([r.text, r.sessionId, r.research], ['The report', undefined, { question: 'Why is the sky blue?', searches: 1, pages: 1 }]);
});

test('research stops at its limits, and saying no uses nothing', async () => {
  const seen = {}, many = Array.from({ length: RESEARCH.searches + 2 }, () => ['WebSearch', { query: 'x' }]);
  await createClaude({ query: digs(seen, many), program: null }).run(ctx({ decision: 'approve' }, { research: true }));
  assert.equal(seen.answers.filter((a) => a.behavior === 'allow').length, RESEARCH.searches);
  assert.match(seen.answers.at(-1).message, /Write the report now/);
  const r = await createClaude({ query: () => assert.fail('Claude was started'), program: null }).run(ctx({ decision: 'decline' }, { research: true }));
  assert.equal(r.research, undefined);
});

test('a note on the research card is added to the question and asked again', async () => {
  const seen = {}, answers = [{ decision: 'changes', note: 'only 2026' }, { decision: 'approve', note: '' }], reviews = [];
  await createClaude({ query: digs(seen, []), program: null }).run(ctx(null, { prompt: 'Best laptops?', research: true, requestReview: async (r) => { reviews.push(r.title); return answers.shift(); } }));
  assert.equal(reviews.length, 2); assert.match(reviews[1], /only 2026/); assert.match(seen.asked, /Best laptops\?\n\nAlso: only 2026/);
});

test('only ordinary public pages can be opened', () => {
  for (const good of ['https://en.wikipedia.org/wiki/Sky', 'http://example.com', 'https://a.b.co.uk/x?y=1']) assert.ok(publicPage(good), good);
  for (const bad of ['http://localhost/', 'http://localhost.', 'http://127.0.0.1:4777/', 'http://2130706433/', 'http://0x7f.1/', 'http://[::1]/', 'http://192.168.1.1/', 'http://router/', 'http://printer.local/', 'https://example.com:8443/', 'https://me:pw@example.com/', 'file:///C:/x', 'javascript:alert(1)', 'nope', undefined]) assert.ok(!publicPage(bad), String(bad));
});

test('switched-off connectors are taken away from Claude, the rest still ask', async () => {
  const seen = {}, off = ['claude.ai Windsor.ai for Social Media'], c = ctx({ decision: 'approve' }, { connectorsOff: off });
  await createClaude({ query: pretend(seen), program: null }).run(c);
  assert.ok(seen.options.disallowedTools.includes('mcp__claude_ai_Windsor_ai_for_Social_Media'));
  assert.equal(seen.options.env.ENABLE_CLAUDEAI_MCP_SERVERS, undefined);
  const before = c.log.reviews.length;
  assert.equal((await seen.options.canUseTool('mcp__x__y', {}, { mcpServer: { name: off[0], source: 'claudeai' } })).behavior, 'deny');
  assert.equal(c.log.reviews.length, before);
  assert.equal(reviewFor('mcp__claude_ai_Google_Drive__search_files', {}).title, 'Use Google Drive: search files');
});

test('the connector list comes from Claude, and all of them off means none are loaded', async () => {
  let looks = 0; const seen = {};
  const servers = [{ name: 'claude.ai Gmail', scope: 'claudeai', tools: [{}, {}] }, { name: 'mine', scope: 'project', status: 'connected' }];
  const lists = () => Object.assign((async function* () {})(), { close() { seen.closed = true; }, mcpServerStatus: async () => servers.map((s) => ({ status: ++looks < 2 ? 'pending' : 'connected', ...s })) });
  let mode = lists; const claude = createClaude({ query: (q) => mode(q), program: null });
  await claude.checkConnectors();
  assert.deepEqual(claude.connectors.list, [{ name: 'claude.ai Gmail', status: 'connected', tools: 2 }]);
  assert.ok(seen.closed);
  mode = pretend(seen); await claude.run(ctx({ decision: 'approve' }, { connectorsOff: ['claude.ai Gmail'] }));
  assert.equal(seen.options.env.ENABLE_CLAUDEAI_MCP_SERVERS, 'false');
  mode = () => { throw new Error('broken'); }; await claude.checkConnectors();
  assert.match(claude.connectors.error, /didn't answer/); assert.equal(claude.connectors.list.length, 1);
});
