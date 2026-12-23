// Opens Anthropic's own sign-in for Claude Code. The browser handles it; this app sees nothing.
import { spawn } from 'node:child_process';
import { claudeProgram, planOnlyEnv } from './agents/claude.mjs';
const program = claudeProgram();
if (!program) { console.error('Claude Code is missing. Run npm install in this folder first.'); process.exit(1); }
spawn(program, ['auth', 'login'], { stdio: 'inherit', env: planOnlyEnv() }).on('exit', (code) => process.exit(code ?? 1));
