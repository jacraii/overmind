// Opens the maker's own sign-in: Anthropic's for Claude Code, or OpenAI's for Codex. The browser handles it; this app sees nothing.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { claudeProgram, planOnlyEnv } from './agents/claude.mjs';
import { codexEnv, codexHome, codexProgram } from './agents/codex.mjs';
const astra = process.argv[2] === 'astra', home = codexHome(), program = astra ? codexProgram() : claudeProgram();
if (astra) fs.mkdirSync(home, { recursive: true });
if (!program) { console.error(`${astra ? 'Codex' : 'Claude Code'} is missing. Run npm install in this folder first.`); process.exit(1); }
spawn(program, astra ? ['login'] : ['auth', 'login'], { stdio: 'inherit', env: astra ? codexEnv(home) : planOnlyEnv() }).on('exit', (code) => process.exit(code ?? 1));
