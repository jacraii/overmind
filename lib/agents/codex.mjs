// Talks to the official, unmodified Codex through its app-server: https://learn.chatgpt.com/docs/app-server
// Overmind gives Codex its own folder for sign-in and history, so it never picks up another Codex login on this computer.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { look } from '../look.mjs';
import { openPage, signInPage } from '../open.mjs';
import { HOUSE_RULES, SIGN_IN_LIMIT, answerFor, reviewFor } from './claude.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const codexHome = () => path.join(process.env.OVERMIND_DATA || path.join(ROOT, 'data'), 'codex');

export function codexProgram() {
  const triple = { 'win32-x64': 'x86_64-pc-windows-msvc', 'win32-arm64': 'aarch64-pc-windows-msvc', 'darwin-x64': 'x86_64-apple-darwin', 'darwin-arm64': 'aarch64-apple-darwin', 'linux-x64': 'x86_64-unknown-linux-musl', 'linux-arm64': 'aarch64-unknown-linux-musl' }[`${process.platform}-${process.arch}`];
  try {
    const main = createRequire(require.resolve('@openai/codex/package.json'));
    const file = path.join(path.dirname(main.resolve(`@openai/codex-${process.platform}-${process.arch}/package.json`)), 'vendor', triple, 'bin', process.platform === 'win32' ? 'codex.exe' : 'codex');
    return fs.existsSync(file) ? file : null;
  } catch { return null; }
}

// Leaving API keys out means turns can only use the ChatGPT plan that signed in, never a surprise API bill.
export function codexEnv(home, env = process.env) {
  const copy = { ...env, CODEX_HOME: home };
  for (const key of Object.keys(copy)) if (/^(OPENAI_|AZURE_OPENAI_|CODEX_(?!HOME$))/i.test(key)) delete copy[key];
  return copy;
}

// Accounts can carry connectors to mail and files, and extras that keep working or open other apps. Agents here only work in the project folder, one turn at a time.
const OFF = ['apps', 'computer_use', 'browser_use', 'browser_use_external', 'multi_agent', 'goals', 'daemon_auto_start', 'daemon_updates', 'plugins', 'memories'];
const SAFE = [...OFF.flatMap((f) => ['-c', `features.${f}=false`]), '-c', 'analytics.enabled=false'];
const status = { type: 'string', enum: ['next', 'doing', 'done'] };
const list = (items) => ({ type: 'array', items });
const object = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const text = { type: 'string' };
const TOOLS = [
  { type: 'function', name: 'update_board', description: 'Update the shared project board every agent reads. Set the goal only when the user sets or changes it. Decisions are ones the user made, not your own ideas.',
    inputSchema: object({ goal: text, add: list(object({ text, status }, ['text', 'status'])), set: list(object({ id: text, status, text }, ['id'])), decisions: list(text) }) },
  { type: 'function', name: 'submit_for_review', description: 'Show finished work to the user and wait for Approve, Decline or Ask for changes.',
    inputSchema: object({ title: text, summary: text, files: list(text) }, ['title', 'summary']) },
  { type: 'function', name: 'list_files', description: 'List the files in the project, or in one folder of it. Needs no approval.', inputSchema: object({ folder: text }) },
  { type: 'function', name: 'read_file', description: 'Read a text file in the project. Needs no approval.', inputSchema: object({ path: text, from_line: { type: 'integer' } }, ['path']) },
  { type: 'function', name: 'search_files', description: 'Find lines containing some text in the project files. Needs no approval.', inputSchema: object({ text }, ['text']) },
];
const LOOKS = { list_files: () => 'Looking at the project files', read_file: (i) => `Reading ${path.basename(String(i.path))}`, search_files: (i) => `Searching for ${i.text}` };
const RULES = `${HOUSE_RULES}\n- To look around, use list_files, read_file and search_files. They need no approval. Every shell command makes the user stop and approve it, so run one only when you must. Use apply_patch for edits.`;
// Codex runs commands through PowerShell. The user only needs the command itself here.
const inner = (command) => String(command).replace(/^"?[^"]*\b(?:powershell|pwsh)(?:\.exe)?"?\s+(?:-NoProfile\s+)?-Command\s+/i, '');

export function describeItem(item) {
  const names = (item.changes ?? []).map((c) => path.basename(c.path)).join(', ');
  switch (item.type) {
    case 'commandExecution': return ['run', `Running ${inner(item.command)}`];
    case 'fileChange': return ['edit', `Editing ${names}`];
    case 'webSearch': return ['web', `Searching the web for ${item.query}`];
    case 'dynamicToolCall': return LOOKS[item.tool] ? ['read', LOOKS[item.tool](item.arguments ?? {})] : item.tool === 'update_board' ? ['board', 'Updating the project board'] : ['review', `Sent for review: ${item.arguments?.title ?? 'finished work'}`];
    case 'mcpToolCall': return ['tool', `Using ${item.tool}`];
    default: return null;
  }
}

export function codexReview(method, p, item) {
  if (method === 'item/fileChange/requestApproval') {
    const verbs = { add: 'Write', delete: 'Delete', update: 'Edit' }, changes = item?.changes ?? [];
    return { type: 'permission', title: changes.length ? changes.map((c) => `${verbs[c.kind.type]} ${path.basename(c.path)}`).join(', ') : 'Change files',
      detail: [p.reason, p.grantRoot && `Folder: ${p.grantRoot}`, ...changes.map((c) => `${c.path}${c.kind.move_path ? `\nMoves to: ${c.kind.move_path}` : ''}\n\n${c.diff}`)].filter(Boolean).join('\n\n') || 'Codex did not say which files.' };
  }
  const host = p.networkApprovalContext?.host;
  return { type: 'permission', title: host ? `Connect to ${host}` : p.kind === 'writeStdin' ? 'Type into a running command' : 'Run a command', detail: [p.reason, p.command, p.cwd && `Folder: ${p.cwd}`].filter(Boolean).join('\n\n') || 'Codex did not give any details.' };
}

const windowOf = (w) => (w ? { percent: w.usedPercent, resetsAt: w.resetsAt ? new Date(w.resetsAt * 1000).toISOString() : null } : null);
export function limitsFrom(snapshot) {
  const windows = [snapshot?.primary, snapshot?.secondary].filter(Boolean), lasting = (mins) => windowOf(windows.find((w) => w.windowDurationMins === mins));
  return windows.length ? { fiveHour: lasting(300), week: lasting(10080) } : null;
}

// One line of JSON per message, both ways.
function connect(program, args, home, { onNotice, onRequest }) {
  const child = spawn(program, args, { env: codexEnv(home), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = new Map();
  let next = 0, gone = null;
  const write = (message) => { if (!gone) child.stdin.write(`${JSON.stringify(message)}\n`); };
  const fail = (error) => { if (gone) return; gone = error; for (const w of waiting.values()) w.reject(error); waiting.clear(); onNotice('gone', error); };
  const quit = () => child.kill(), closed = new Promise((r) => child.once('close', r).once('error', r));
  process.once('exit', quit);
  child.stdin.on('error', () => {});
  child.on('error', () => fail(new Error('Codex could not start. Run npm install in the app folder.')));
  child.on('close', () => { process.off('exit', quit); fail(new Error('Codex closed before finishing. Try sending it again.')); });
  createInterface({ input: child.stdout }).on('line', async (line) => {
    let m;
    try { m = JSON.parse(line); } catch { return; }
    if (m.method && m.id !== undefined) {
      try { write({ id: m.id, result: await onRequest(m.method, m.params ?? {}) }); } catch (e) { write({ id: m.id, error: { code: -32601, message: e.message } }); }
    } else if (m.method) onNotice(m.method, m.params ?? {});
    else if (waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result); }
  });
  return {
    tell: (method, params) => write(params ? { method, params } : { method }),
    call: (method, params = {}, ms = 60_000) => new Promise((resolve, reject) => {
      if (gone) return reject(gone);
      const id = ++next, timer = setTimeout(() => { waiting.delete(id); reject(new Error('Codex took too long to answer.')); }, ms);
      const settle = (fn) => (v) => { clearTimeout(timer); fn(v); };
      waiting.set(id, { resolve: settle(resolve), reject: settle(reject) });
      write({ method, id, params });
    }),
    // Lets Codex save the chat and leave by itself. Forcing it also ends any command it started.
    async close(force) {
      if (!force) { child.stdin.end(); if (await Promise.race([closed.then(() => true), pause(4000)])) return; }
      if (process.platform === 'win32' && child.pid) execFile('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }, () => child.kill()); else child.kill();
      await Promise.race([closed, pause(4000)]);
    },
  };
}

export function createCodex({ program = codexProgram(), home = codexHome(), config = [], first = [], open = openPage } = {}) {
  let signIn = null;
  const agent = {
    id: 'astra', name: 'Astra', maker: 'Codex', connected: false,
    setup: 'Press Sign in to Astra first.',
    signing: null, changed() {},

    refresh() {
      if (!program) { agent.setup = 'Codex is missing. Run npm install in the app folder.'; return Promise.resolve(false); }
      fs.mkdirSync(home, { recursive: true });
      return new Promise((resolve) => {
        execFile(program, [...first, 'login', 'status'], { env: codexEnv(home), timeout: 20_000, windowsHide: true }, (error, out, err) => {
          agent.connected = !error && /using ChatGPT/i.test(`${out}${err}`);
          resolve(agent.connected);
        });
      });
    },

    // Codex makes the page's address and waits for the browser to come back to this computer.
    async signIn() {
      if (!program) throw new Error(agent.setup);
      agent.stopSignIn(); fs.mkdirSync(home, { recursive: true });
      const mine = signIn = {};
      agent.signing = { url: null }; agent.changed();
      const over = async (error) => {
        if (mine.over) return; mine.over = true;
        clearTimeout(mine.late); await mine.server.close();
        if (signIn !== mine) return; // cancelled, or started again
        signIn = null; await agent.refresh();
        agent.signing = agent.connected ? null : { error: error || 'That sign-in didn\'t finish. Try again.' }; agent.changed();
      };
      mine.server = connect(program, [...first, 'app-server', ...SAFE, ...config], home, {
        onRequest() { throw new Error('Overmind does not support that.'); },
        onNotice(method, p) { if (method === 'gone') over(p.message); else if (method === 'account/login/completed') over(p.success ? '' : p.error); },
      });
      mine.late = setTimeout(over, SIGN_IN_LIMIT);
      try {
        await mine.server.call('initialize', { clientInfo: { name: 'overmind', title: 'Overmind', version: '0.2.0' }, capabilities: { experimentalApi: true, requestAttestation: false } });
        mine.server.tell('initialized');
        const url = signInPage((await mine.server.call('account/login/start', { type: 'chatgpt' })).authUrl);
        if (!url) throw new Error('Codex did not give a sign-in page.');
        if (signIn !== mine) return;
        agent.signing = { url }; agent.changed(); open(url);
      } catch (e) { await over(e.message); }
    },
    stopSignIn() { const old = signIn; signIn = null; if (old && !old.over) { old.over = true; clearTimeout(old.late); old.server?.close(true); } if (agent.signing) { agent.signing = null; agent.changed(); } },

    async run(ctx) {
      if (!program) throw new Error(agent.setup);
      fs.mkdirSync(home, { recursive: true });
      const said = [], items = new Map(), streamed = new Set();
      let threadId, turnId, before = null, total = null, trouble = '', settle;
      const over = new Promise((resolve, reject) => { settle = { resolve, reject }; });
      over.catch(() => {});

      const ask = async (method, params, extra) => {
        const answer = await ctx.requestReview(codexReview(method, params, extra));
        // Codex only hears yes or no, so the user's note follows as a message in the same turn.
        const heard = answer.decision !== 'approve' || answer.note;
        if (heard && !ctx.signal.aborted) server.call('turn/steer', { threadId, expectedTurnId: params.turnId, input: say(answerFor(answer)) }).catch(() => {});
        return { decision: answer.decision === 'approve' ? 'accept' : 'decline' };
      };
      const useTool = async ({ tool, arguments: input }) => {
        const { goal, add, set, decisions } = input ?? {};
        if (tool === 'update_board') return ctx.updateBoard({ goal, add, set, decisions });
        if (tool === 'submit_for_review') return answerFor(await ctx.requestReview(reviewFor('mcp__board__submit_for_review', input)));
        if (LOOKS[tool]) return look(ctx.cwd, tool, input);
        throw new Error('That tool does not exist.');
      };
      const server = connect(program, [...first, 'app-server', ...SAFE, ...config], home, {
        async onRequest(method, p) {
          switch (method) {
            case 'item/commandExecution/requestApproval': case 'item/fileChange/requestApproval': return ask(method, p, items.get(p.itemId));
            case 'item/tool/call':
              try { return { success: true, contentItems: [{ type: 'inputText', text: await useTool(p) }] }; } catch (e) { return { success: false, contentItems: [{ type: 'inputText', text: e.message }] }; }
            // Wider access than one approved step is always refused.
            case 'item/permissions/requestApproval': return { permissions: {}, scope: 'turn' };
            case 'item/tool/requestUserInput': return { answers: {} };
            case 'mcpServer/elicitation/request': return { action: 'decline', content: null, _meta: null };
            default: throw new Error('Overmind does not support that.');
          }
        },
        onNotice(method, p) {
          if (method === 'gone') return settle.reject(p);
          if (p.threadId && threadId && p.threadId !== threadId) return;
          const item = p.item;
          if (method === 'item/agentMessage/delta') { streamed.add(p.itemId); ctx.onText(p.delta); }
          else if (method === 'item/started') { items.set(item.id, item); const what = describeItem(item); if (what) ctx.onActivity(...what); }
          else if (method === 'item/completed') {
            if (item.type === 'agentMessage' && item.text) { said.push(item.text); ctx.onText(streamed.has(item.id) ? '\n\n' : `${item.text}\n\n`); }
            if (item.type === 'fileChange' && item.status === 'completed') for (const c of item.changes) { const file = path.resolve(ctx.cwd, c.kind.move_path || c.path); ctx.onFile(path.relative(ctx.cwd, file) || file); }
          }
          else if (method === 'thread/tokenUsage/updated' && p.turnId === turnId) { const u = p.tokenUsage; before ??= minus(u.total, u.last); total = u.total; }
          else if (method === 'turn/started') turnId = p.turn.id;
          else if (method === 'error' && !p.willRetry) trouble = p.error.message;
          else if (method === 'turn/completed') {
            if (p.turn.status === 'completed') settle.resolve();
            else settle.reject(new Error(p.turn.error?.message || trouble || 'Codex stopped before finishing.'));
          }
        },
      });
      const abort = () => { settle.reject(new Error('stopped')); server.close(true); };
      ctx.signal.addEventListener('abort', abort, { once: true });
      try {
        if (ctx.signal.aborted) throw new Error('stopped');
        await server.call('initialize', { clientInfo: { name: 'overmind', title: 'Overmind', version: '0.2.0' }, capabilities: { experimentalApi: true, requestAttestation: false } });
        server.tell('initialized');
        // Nothing runs or changes without the user: files are read-only until a step is approved, and approvals always go to a person.
        const rules = { cwd: ctx.cwd, approvalPolicy: 'untrusted', approvalsReviewer: 'user', sandbox: 'read-only', developerInstructions: `${RULES}\nConnected teammates: ${ctx.teammates.join(', ') || 'none right now'}.` };
        let opened = null;
        for (let i = 0; ctx.resume && !opened && i < 8; i++) {
          try { opened = await server.call('thread/resume', { threadId: ctx.resume, excludeTurns: true, ...rules }); } catch (e) {
            if (ctx.signal.aborted) throw e;
            if (!/active writer/.test(e.message)) break; // the old chat is gone, so start a new one
            await pause(500);
          }
        }
        opened ??= await server.call('thread/start', { ...rules, dynamicTools: TOOLS });
        threadId = opened.thread.id;
        turnId = (await server.call('turn/start', { threadId, input: [...say(ctx.prompt), ...(ctx.images ?? []).flatMap((p) => [...say(p.label), { type: 'localImage', path: p.file }])] })).turn.id;
        await over;
        const u = total && minus(total, before), limits = await server.call('account/rateLimits/read', {}, 8000).then((r) => limitsFrom(r.rateLimitsByLimitId?.codex ?? r.rateLimits), () => null);
        // Codex counts cached tokens inside its input number. Split them so nothing is counted twice.
        const usage = u && { input: Math.max(0, u.inputTokens - u.cachedInputTokens - u.cacheWriteInputTokens), output: u.outputTokens, cacheRead: u.cachedInputTokens, cacheWrite: u.cacheWriteInputTokens };
        return { text: said.join('\n\n'), sessionId: threadId, usage, limits };
      } finally {
        ctx.signal.removeEventListener('abort', abort);
        await server.close(ctx.signal.aborted);
      }
    },
  };
  return agent;
}

const say = (words) => [{ type: 'text', text: words, text_elements: [] }];
const pause = (ms) => new Promise((r) => setTimeout(r, ms).unref());
const minus = (a, b) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, (v || 0) - (b[k] || 0)]));
