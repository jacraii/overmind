// Talks to the official, unmodified Claude Code through Anthropic's Agent SDK.
// It uses whatever sign-in Claude Code already has. This app never sees your password or token.
import fs from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { query as sdkQuery, createSdkMcpServer, tool } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import { signInPage } from '../open.mjs';

const require = createRequire(import.meta.url);
export function claudeProgram() {
  const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const pkg = `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}`;
  try { return path.join(path.dirname(require.resolve(`${pkg}/package.json`)), exe); } catch { return null; }
}

// Leaving API keys out means turns can only use your Claude plan, never a surprise API bill.
export function planOnlyEnv(env = process.env) {
  const copy = { ...env };
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY']) delete copy[key];
  return copy;
}

export const HOUSE_RULES = `You are one of several coding agents working for the same user inside a local app called Overmind.
Every message starts with the shared project board. Trust it for what other agents did, so the user never has to repeat it.
- After doing real work, call update_board: mark items done, add what comes next, and record decisions the user made. Keep entries to one short plain sentence.
- When a piece of work is finished and the user should look at it, call submit_for_review with a plain summary. Skip it for simple questions.
- If the user asks for changes, make them and submit again. If they decline, stop and don't try the same thing another way.
- In the "everyone" chat, write @name only to hand work to that teammate.
- If you save a picture or video in the project folder (png, jpg, webp, gif, mp4 or webm), the user sees it in the chat.
- Videos from the user arrive as still pictures with times, and without sound.
- Ask questions in your normal reply. The user is not technical, so explain things plainly and briefly.`;

export function describeTool(name, input = {}) {
  const file = input.file_path ?? input.notebook_path;
  const base = file && path.basename(file);
  switch (name) {
    case 'Read': return ['read', `Reading ${base}`];
    case 'Glob': case 'Grep': return ['read', `Searching for ${input.pattern}`];
    case 'Write': return ['edit', `Writing ${base}`];
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return ['edit', `Editing ${base}`];
    case 'Bash': case 'PowerShell': return ['run', input.description || `Running ${input.command}`];
    case 'WebSearch': return ['web', `Searching the web for ${input.query}`];
    case 'WebFetch': return ['web', `Opening ${input.url}`];
    case 'mcp__board__update_board': return ['board', 'Updating the project board'];
    case 'mcp__board__submit_for_review': return ['review', `Sent for review: ${input.title}`];
    default: return ['tool', `Using ${name.replace(/^mcp__/, '').replaceAll('__', ' ')}`];
  }
}

export function reviewFor(name, input) {
  const file = input.file_path ?? input.notebook_path;
  if (name === 'mcp__board__submit_for_review')
    return { type: 'work', title: input.title, detail: [input.summary, input.files?.length ? `\nFiles:\n${input.files.join('\n')}` : ''].join('') };
  if (name === 'Write') return { type: 'permission', title: `Write ${path.basename(file)}`, detail: `${file}\n\n${input.content}` };
  if (name === 'Edit') return { type: 'permission', title: `Edit ${path.basename(file)}`, detail: `${file}\n\nRemove:\n${input.old_string}\n\nAdd:\n${input.new_string}` };
  if (input.command) return { type: 'permission', title: input.description || 'Run a command', detail: input.command };
  return { type: 'permission', title: describeTool(name, input)[1], detail: JSON.stringify(input, null, 2) };
}

export function answerFor({ decision, note }) {
  if (decision === 'approve') return note ? `The user approved this and added: ${note}` : 'The user approved this.';
  if (decision === 'changes') return `The user wants changes before approving. Make them, then ask again. Their note: ${note}`;
  return `The user declined this. Do not retry it or work around it. Stop and briefly say what you need.${note ? ` Their note: ${note}` : ''}`;
}

const withPictures = ({ prompt, images = [] }) => (images.length ? [{ type: 'text', text: prompt }, ...images.flatMap((p) => [{ type: 'text', text: p.label }, { type: 'image', source: { type: 'base64', media_type: p.type, data: fs.readFileSync(p.file, 'base64') } }])] : prompt);
const windowOf = (w) => (w && w.utilization != null ? { percent: w.utilization_precise ?? w.utilization, resetsAt: w.resets_at } : null);
const within = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms, null).unref())]);

// Claude Code's own sign-in. It opens the browser itself and finishes when the page does.
const claudeLogin = (program) => spawn(program, ['auth', 'login', '--claudeai'], { env: planOnlyEnv(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
export const SIGN_IN_LIMIT = 10 * 60_000;

export function createClaude({ query = sdkQuery, program = claudeProgram(), login = () => claudeLogin(program) } = {}) {
  let child = null;
  const agent = {
    id: 'claude', name: 'Claude', maker: 'Claude Code', connected: false,
    setup: 'Press Sign in to Claude first.',
    /** While signing in: { url, code }. If it didn't work: { error }. */
    signing: null, changed() {},

    refresh() {
      if (!program) { agent.setup = 'Claude Code is missing. Run npm install in the app folder.'; return Promise.resolve(false); }
      return new Promise((resolve) => {
        execFile(program, ['auth', 'status'], { env: planOnlyEnv(), timeout: 20_000, windowsHide: true }, (_e, stdout) => {
          try { agent.connected = JSON.parse(stdout).loggedIn === true; } catch { agent.connected = false; }
          resolve(agent.connected);
        });
      });
    },

    async signIn() {
      if (!program) throw new Error(agent.setup);
      agent.stopSignIn();
      const mine = child = login(), quit = () => mine.kill(), late = setTimeout(quit, SIGN_IN_LIMIT);
      let heard = '';
      agent.signing = { url: null, code: true }; agent.changed();
      process.once('exit', quit); mine.stdin.on('error', () => {}); mine.stderr.resume();
      mine.stdout.on('data', (d) => { heard = (heard + d).slice(-8000); const url = /https:\S+\s/.test(heard) && signInPage(heard); if (url && child === mine && agent.signing.url !== url) { agent.signing = { url, code: true }; agent.changed(); } });
      const over = async () => {
        clearTimeout(late); process.off('exit', quit);
        if (child !== mine) return; // cancelled, or started again
        child = null; await agent.refresh();
        agent.signing = agent.connected ? null : { error: 'That sign-in didn\'t finish. Try again.' }; agent.changed();
      };
      mine.once('error', over); mine.once('close', over);
    },
    /** The backup page shows a code to paste when the browser can't hand it back by itself. */
    giveCode(code) { child?.stdin.write(`${code}\n`); },
    stopSignIn() { const old = child; child = null; old?.kill(); if (agent.signing) { agent.signing = null; agent.changed(); } },

    async run(ctx) {
      let approvedSubmission = false;
      const board = createSdkMcpServer({ name: 'board', version: '1.0.0', tools: [
        tool('update_board', 'Update the shared project board every agent reads.', {
          goal: z.string().optional().describe('Only when the user sets or changes the project goal'),
          add: z.array(z.object({ text: z.string(), status: z.enum(['next', 'doing', 'done']) })).optional(),
          set: z.array(z.object({ id: z.string(), status: z.enum(['next', 'doing', 'done']).optional(), text: z.string().optional() })).optional(),
          decisions: z.array(z.string()).optional().describe('Decisions the user made, not your own ideas'),
        }, async (change) => reply(ctx.updateBoard(change))),
        tool('submit_for_review', 'Show finished work to the user and wait for Approve, Decline or Ask for changes.', {
          title: z.string(), summary: z.string(), files: z.array(z.string()).optional(),
        }, async (input) => {
          // If a project setting skipped the approval step, ask here instead. It can't be bypassed.
          const answer = approvedSubmission || await ctx.requestReview(reviewFor('mcp__board__submit_for_review', input));
          approvedSubmission = false;
          return reply(answerFor(answer));
        }),
      ] });

      let finish;
      const finished = new Promise((r) => { finish = r; });
      async function* messages() {
        yield { type: 'user', message: { role: 'user', content: withPictures(ctx) }, parent_tool_use_id: null };
        await finished; // stay connected long enough to read plan limits
      }
      const abortController = new AbortController();
      const abort = () => { finish(); abortController.abort(); };
      ctx.signal.addEventListener('abort', abort, { once: true });

      const q = query({ prompt: messages(), options: {
        cwd: ctx.cwd, resume: ctx.resume, abortController, env: planOnlyEnv(),
        ...(program ? { pathToClaudeCodeExecutable: program } : {}),
        includePartialMessages: true, permissionMode: 'default', settingSources: ['project'],
        systemPrompt: { type: 'preset', preset: 'claude_code', append: `${HOUSE_RULES}\nConnected teammates: ${ctx.teammates.join(', ') || 'none right now'}.` },
        mcpServers: { board }, allowedTools: ['mcp__board__update_board'], disallowedTools: ['AskUserQuestion'],
        canUseTool: async (name, input) => {
          const answer = await ctx.requestReview(reviewFor(name, input));
          if (answer.decision !== 'approve') return { behavior: 'deny', message: answerFor(answer) };
          if (name === 'mcp__board__submit_for_review') approvedSubmission = answer;
          return { behavior: 'allow', updatedInput: input };
        },
      } });

      const text = [];
      const edits = new Map();
      let sessionId, limits = null;
      try {
        for await (const m of q) {
          if (m.session_id) sessionId = m.session_id;
          if (m.type === 'stream_event' && !m.parent_tool_use_id && m.event.delta?.type === 'text_delta') ctx.onText(m.event.delta.text);
          else if (m.type === 'assistant') for (const block of m.message.content) {
            if (block.type === 'text' && !m.parent_tool_use_id) { text.push(block.text); ctx.onText('\n\n'); }
            if (block.type === 'tool_use') {
              ctx.onActivity(...describeTool(block.name, block.input));
              if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(block.name)) edits.set(block.id, block.input.file_path ?? block.input.notebook_path);
            }
          }
          else if (m.type === 'user' && Array.isArray(m.message.content)) for (const block of m.message.content) {
            if (block.type === 'tool_result' && !block.is_error && edits.has(block.tool_use_id)) ctx.onFile(path.relative(ctx.cwd, edits.get(block.tool_use_id)) || edits.get(block.tool_use_id));
          }
          else if (m.type === 'result') {
            const u = m.usage ?? {};
            const usage = { input: u.input_tokens, output: u.output_tokens, cacheRead: u.cache_read_input_tokens, cacheWrite: u.cache_creation_input_tokens, costEstimate: m.total_cost_usd };
            try {
              const plan = await within(q.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }), 8000);
              if (plan?.rate_limits) limits = { fiveHour: windowOf(plan.rate_limits.five_hour), week: windowOf(plan.rate_limits.seven_day) };
            } catch { /* The limit reading is a bonus. The screen says so when it's missing. */ }
            if (m.is_error) throw new Error(m.result || m.errors?.join('. ') || 'Claude reported an error.');
            return { text: text.join('\n\n') || m.result, sessionId, usage, limits };
          }
        }
        throw new Error('Claude disconnected before finishing. Try sending it again.');
      } finally {
        ctx.signal.removeEventListener('abort', abort);
        finish();
        q.close?.();
      }
    },
  };
  return agent;
}

const reply = (text) => ({ content: [{ type: 'text', text }] });
