// Look-only tools for agents. They can't change anything and can't leave the project folder.
import path from 'node:path';
import { open, readFile, realpath, stat } from 'node:fs/promises';
import { listFiles } from './system.mjs';

const BIG = 2_000_000;
export async function inside(root, name) {
  const top = await realpath(root), file = await realpath(path.resolve(top, String(name ?? ''))).catch(() => { throw new Error(`${name} was not found.`); });
  const rel = path.relative(top, file); // after following links, so a shortcut can't lead outside
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('That is outside the project folder. Ask the user first by running a command.');
  return file;
}
async function textOf(file) {
  const { size } = await stat(file), handle = await open(file), start = Buffer.alloc(Math.min(size, 4096));
  try { await handle.read(start, 0, start.length, 0); } finally { await handle.close(); }
  if (start.includes(0)) throw new Error('That is not a text file.');
  if (size > BIG) throw new Error('That file is too big to read here.');
  return readFile(file, 'utf8');
}

export async function look(root, tool, input = {}) {
  if (tool === 'list_files') {
    const { files, more } = await listFiles(await inside(root, input.folder || '.'), { maxFiles: 1000, maxFolders: 600 });
    return `${files.join('\n') || 'No files.'}${more ? '\n(There are more. List a smaller folder.)' : ''}`;
  }
  if (tool === 'read_file') {
    const lines = (await textOf(await inside(root, input.path))).split(/\r?\n/), from = Math.max(1, Math.floor(input.from_line) || 1), part = [];
    let used = 0, n = from - 1;
    while (n < lines.length && used + lines[n].length < 60_000) { used += lines[n].length + 1; part.push(lines[n]); n += 1; }
    if (!part.length && n < lines.length) return `${lines[n].slice(0, 60_000)}\n(This line was cut.)`;
    return `${part.join('\n')}${n < lines.length ? `\n(${lines.length} lines in all. Continue from line ${n + 1}.)` : ''}`;
  }
  const words = String(input.text ?? '').toLowerCase(), hits = [];
  if (!words) throw new Error('Say what to search for.');
  const { files, more } = await listFiles(root, { maxFiles: 3000, maxFolders: 1500 });
  for (const name of files) {
    const body = await inside(root, name).then(textOf).catch(() => null);
    body?.split(/\r?\n/).forEach((line, i) => { if (hits.length < 100 && line.toLowerCase().includes(words)) hits.push(`${name}:${i + 1}: ${line.trim().slice(0, 200)}`); });
    if (hits.length >= 100) break;
  }
  return `${hits.join('\n') || 'Nothing found.'}${hits.length >= 100 || more ? '\n(There may be more.)' : ''}`;
}
