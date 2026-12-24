// Real readings from this computer, and a list of the project's file names for the map.
import os from 'node:os';
import path from 'node:path';
import { readdir } from 'node:fs/promises';

const totals = () => os.cpus().reduce((t, c) => { const all = Object.values(c.times).reduce((a, b) => a + b, 0); return { all: t.all + all, idle: t.idle + c.times.idle }; }, { all: 0, idle: 0 });

export function createMonitor() {
  let last = totals();
  return () => {
    const now = totals(), all = now.all - last.all, idle = now.idle - last.idle;
    last = now;
    const total = os.totalmem(), used = total - os.freemem();
    return { cpu: all ? Math.round((1 - idle / all) * 100) : 0, ram: Math.round((used / total) * 100), usedGb: +(used / 2 ** 30).toFixed(1), totalGb: Math.round(total / 2 ** 30), up: Math.round(process.uptime()) };
  };
}

const SKIP = new Set(['node_modules', 'dist', 'build', '__pycache__', 'venv']);
/** Names only, widest folders first, with hard limits so a huge folder can't slow the app down. */
export async function listFiles(root, { maxFiles = 360, maxFolders = 250, only = null } = {}) {
  const files = [], queue = [''];
  let folders = 0;
  while (queue.length && files.length < maxFiles && folders < maxFolders) {
    const dir = queue.shift();
    folders += 1;
    const entries = await readdir(path.join(root, dir), { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
      const name = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) queue.push(name);
      else if (e.isFile() && (!only || only.test(e.name)) && files.length < maxFiles) files.push(name);
    }
  }
  return { files, more: queue.length > 0 || files.length >= maxFiles };
}
