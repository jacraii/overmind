import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createClaude, planOnlyEnv } from '../lib/agents/claude.mjs';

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
